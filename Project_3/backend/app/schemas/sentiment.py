"""Pydantic request and response schemas for VANTA SENSE API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from app.config import MAX_BATCH_REVIEWS, MAX_REVIEW_CHARS


class TokenContribution(BaseModel):
    token: str
    tfidf_weight: float
    model_coefficient: float
    contribution: float
    direction: Literal["POSITIVE", "NEGATIVE"]


class ModelInfoSummary(BaseModel):
    model_name: str
    algorithm: str
    version: str
    vocabulary_size: int


class PredictRequest(BaseModel):
    review_text: str = Field(..., description="Amazon product review text to classify.")
    save_history: bool = Field(default=True, description="Persist prediction in user history.")

    @field_validator("review_text")
    @classmethod
    def validate_review_text(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("review_text must be a string.")
        stripped = value.strip()
        if not stripped:
            raise ValueError("Review text cannot be empty or whitespace only.")
        if len(stripped) > MAX_REVIEW_CHARS:
            raise ValueError(
                f"Review text exceeds maximum allowed length of {MAX_REVIEW_CHARS:,} characters."
            )
        return stripped


class PredictResponse(BaseModel):
    review_text: str
    cleaned_text: str
    sentiment: Literal["POSITIVE", "NEGATIVE"]
    predicted_class: int
    positive_probability: float
    negative_probability: float
    processing_time_ms: float
    model_info: ModelInfoSummary
    token_contributions: list[TokenContribution] = Field(default_factory=list)


class BatchPredictRequest(BaseModel):
    reviews: list[str] = Field(..., description="List of review strings to classify.")
    source: str = Field(default="batch_api")
    save_history: bool = Field(default=True, description="Persist batch predictions in user history.")

    @field_validator("reviews")
    @classmethod
    def validate_reviews(cls, value: list[str]) -> list[str]:
        if not value:
            raise ValueError("Reviews list cannot be empty.")
        if len(value) > MAX_BATCH_REVIEWS:
            raise ValueError(
                f"Batch exceeds maximum allowed size of {MAX_BATCH_REVIEWS:,} reviews."
            )
        cleaned_items: list[str] = []
        for idx, item in enumerate(value):
            if not isinstance(item, str) or not item.strip():
                raise ValueError(f"Review at index {idx} cannot be empty.")
            if len(item.strip()) > MAX_REVIEW_CHARS:
                raise ValueError(
                    f"Review at index {idx} exceeds maximum length of {MAX_REVIEW_CHARS:,} characters."
                )
            cleaned_items.append(item.strip())
        return cleaned_items


class BatchPredictionItem(BaseModel):
    index: int
    review_text: str
    sentiment: Literal["POSITIVE", "NEGATIVE"]
    predicted_class: int
    positive_probability: float
    negative_probability: float


class BatchSummary(BaseModel):
    total_reviews: int
    positive_count: int
    negative_count: int
    positive_percentage: float
    negative_percentage: float
    avg_positive_probability: float
    processing_time_ms: float


class BatchPredictResponse(BaseModel):
    results: list[BatchPredictionItem]
    summary: BatchSummary
    model_info: ModelInfoSummary


class UploadAnalyzeResponse(BaseModel):
    filename: str
    selected_column: str
    available_columns: list[str]
    skipped_empty_rows: int
    results: list[BatchPredictionItem]
    summary: BatchSummary
    model_info: ModelInfoSummary


class HistoryItem(BaseModel):
    id: int
    review_text: str
    sentiment: Literal["POSITIVE", "NEGATIVE"]
    predicted_class: int
    positive_probability: float
    negative_probability: float
    source: str
    processing_time_ms: float
    created_at: str


class HistoryResponse(BaseModel):
    items: list[HistoryItem]
    total_matching: int
    stats: dict[str, Any]


class ClearHistoryResponse(BaseModel):
    cleared: bool
    deleted_count: int
