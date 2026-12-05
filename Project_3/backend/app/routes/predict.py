"""Prediction and CSV batch analysis endpoints for VANTA SENSE."""

from __future__ import annotations

import io
import logging
from typing import Optional

import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.config import MAX_BATCH_REVIEWS, MAX_REVIEW_CHARS, MAX_UPLOAD_BYTES
from app.schemas.sentiment import (
    BatchPredictRequest,
    BatchPredictResponse,
    PredictRequest,
    PredictResponse,
    UploadAnalyzeResponse,
)
from app.services.history_service import history_service
from app.services.model_service import (
    InvalidReviewContentError,
    ModelNotLoadedError,
    model_service,
)
from training.text_cleaner import clean_review_text, is_valid_review_text

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Prediction"])

AUTO_COLUMN_CANDIDATES = (
    "review_text",
    "review_body",
    "customer_review",
    "review",
    "reviews",
    "content",
    "text",
    "body",
    "comment",
    "comments",
    "feedback",
    "message",
    "description",
    "summary",
    "title",
    "opinion",
)

AUTO_SUBSTRING_HINTS = ("review", "text", "content", "comment", "feedback", "body", "opinion")


def _record_single_safe(result: dict, source: str = "single") -> None:
    try:
        history_service.record_prediction(
            review_text=result["review_text"],
            sentiment=result["sentiment"],
            predicted_class=result["predicted_class"],
            positive_probability=result["positive_probability"],
            negative_probability=result["negative_probability"],
            source=source,
            processing_time_ms=result["processing_time_ms"],
        )
    except Exception as exc:
        logger.warning("Failed to persist single prediction history: %s", exc)


def _record_batch_safe(items: list[dict], source: str) -> None:
    try:
        history_service.record_batch(items, source=source)
    except Exception as exc:
        logger.warning("Failed to persist batch prediction history: %s", exc)


@router.post("/predict", response_model=PredictResponse)
def predict_sentiment(payload: PredictRequest) -> dict:
    """Classify sentiment for a single product review using the trained ML pipeline."""
    try:
        result = model_service.predict_single(payload.review_text)
    except ModelNotLoadedError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except InvalidReviewContentError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if payload.save_history:
        _record_single_safe(result, source="single")
    return result


@router.post("/predict/batch", response_model=BatchPredictResponse)
def predict_batch_sentiment(payload: BatchPredictRequest) -> dict:
    """Classify sentiment for a batch of reviews in a single vectorized ML inference pass."""
    try:
        output = model_service.predict_batch(payload.reviews)
    except ModelNotLoadedError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except InvalidReviewContentError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if payload.save_history:
        _record_batch_safe(output["results"], source=payload.source or "batch_api")
    return output


def _resolve_csv_column(df: pd.DataFrame, requested_column: Optional[str]) -> str:
    """Resolve target text column in uploaded CSV using name match or text-density heuristic."""
    columns = [str(c) for c in df.columns.tolist()]
    if requested_column and requested_column.strip():
        req = requested_column.strip()
        if req in columns:
            return req
        lower_map = {col.lower(): col for col in columns}
        if req.lower() in lower_map:
            return lower_map[req.lower()]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Selected column '{req}' was not found in CSV. "
                f"Available columns: {', '.join(columns)}"
            ),
        )

    lower_map = {col.lower().strip(): col for col in columns}
    for candidate in AUTO_COLUMN_CANDIDATES:
        if candidate in lower_map:
            return lower_map[candidate]

    for col in columns:
        col_lower = col.lower().strip()
        if any(hint in col_lower for hint in AUTO_SUBSTRING_HINTS):
            return col

    if len(columns) == 1:
        return columns[0]

    # Content heuristic: pick the column containing the richest alphabetic text on sample rows.
    sample_df = df.head(25)
    best_col = None
    best_score = 0.0
    for col in columns:
        vals = [str(v) for v in sample_df[col].dropna().tolist()]
        if not vals:
            continue
        alpha_avg = sum(sum(1 for ch in v if ch.isalpha()) for v in vals) / len(vals)
        if alpha_avg > best_score:
            best_score = alpha_avg
            best_col = col

    if best_col is not None and best_score >= 4.0:
        return best_col

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=(
            "Could not auto-detect the review text column. Please select the text column manually. "
            f"Available columns: {', '.join(columns)}"
        ),
    )


@router.post("/analyze/upload", response_model=UploadAnalyzeResponse)
async def analyze_csv_upload(
    file: UploadFile = File(...),
    column_name: Optional[str] = Form(None),
) -> dict:
    """Validate an uploaded CSV file and classify every review row with the trained model."""
    filename = file.filename or "uploaded.csv"
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a valid `.csv` file.",
        )

    allowed_mimes = {
        "text/csv",
        "application/csv",
        "application/vnd.ms-excel",
        "text/plain",
        "application/octet-stream",
        "",
    }
    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type not in allowed_mimes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{content_type}'. Please upload a CSV file.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded CSV file is empty.",
        )
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed upload size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    try:
        decoded_text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded_text = raw_bytes.decode("latin-1", errors="replace")

    try:
        df = pd.read_csv(io.StringIO(decoded_text))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to parse CSV file: {exc}",
        ) from exc

    if df.empty or len(df.columns) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file contains no data rows or columns.",
        )

    available_columns = [str(c) for c in df.columns.tolist()]
    selected_col = _resolve_csv_column(df, column_name)

    series = df[selected_col]
    valid_reviews: list[str] = []
    skipped_empty = 0

    for val in series.tolist():
        if pd.isna(val):
            skipped_empty += 1
            continue
        text = str(val).strip()
        if not text:
            skipped_empty += 1
            continue
        if len(text) > MAX_REVIEW_CHARS:
            text = text[:MAX_REVIEW_CHARS]
        cleaned_preview = clean_review_text(text)
        if not is_valid_review_text(cleaned_preview, min_alpha_chars=2):
            skipped_empty += 1
            continue
        valid_reviews.append(text)

    if not valid_reviews:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Column '{selected_col}' contains no readable review text (only empty or numeric/symbol values). "
                f"Please pick the column containing written reviews from: {', '.join(available_columns)}."
            ),
        )

    if len(valid_reviews) > MAX_BATCH_REVIEWS:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=(
                f"CSV contains {len(valid_reviews):,} reviews, exceeding the batch limit of "
                f"{MAX_BATCH_REVIEWS:,} reviews per upload."
            ),
        )

    try:
        output = model_service.predict_batch(valid_reviews)
    except ModelNotLoadedError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except InvalidReviewContentError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    _record_batch_safe(output["results"], source=f"csv:{filename}")

    return {
        "filename": filename,
        "selected_column": selected_col,
        "available_columns": available_columns,
        "skipped_empty_rows": skipped_empty,
        "results": output["results"],
        "summary": output["summary"],
        "model_info": output["model_info"],
    }
