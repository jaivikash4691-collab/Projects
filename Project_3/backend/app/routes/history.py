"""Prediction history retrieval and clearing endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status

from app.schemas.sentiment import ClearHistoryResponse, HistoryResponse
from app.services.history_service import history_service

router = APIRouter(tags=["History"])


@router.get("/history", response_model=HistoryResponse)
def get_prediction_history(
    sentiment: str = Query(default="ALL", description="Filter: ALL, POSITIVE, or NEGATIVE"),
    search: str = Query(default="", description="Case-insensitive review text filter"),
    limit: int = Query(default=200, ge=1, le=500),
) -> dict:
    """Fetch stored prediction history and aggregated application-user prediction statistics."""
    try:
        return history_service.get_history(sentiment=sentiment, search=search, limit=limit)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve prediction history: {exc}",
        ) from exc


@router.post("/history/clear", response_model=ClearHistoryResponse)
def clear_prediction_history() -> dict:
    """Clear all saved user prediction history records."""
    try:
        deleted = history_service.clear_history()
        return {"cleared": True, "deleted_count": deleted}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to clear prediction history: {exc}",
        ) from exc
