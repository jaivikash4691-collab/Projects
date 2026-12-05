"""Health check endpoint for VANTA SENSE backend."""

from __future__ import annotations

import time
from datetime import datetime, timezone

from fastapi import APIRouter, Request

from app.services.history_service import history_service
from app.services.model_service import model_service

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(request: Request) -> dict:
    """Return service health, ML model readiness, and auxiliary DB status."""
    started_at = getattr(request.app.state, "started_at", time.time())
    uptime_seconds = round(time.time() - started_at, 2)
    model_loaded = model_service.is_loaded
    db_ok = history_service.is_healthy()

    model_summary = model_service.get_model_summary() if model_loaded else None

    return {
        "status": "healthy" if model_loaded else "degraded",
        "model_loaded": model_loaded,
        "database_connected": db_ok,
        "uptime_seconds": uptime_seconds,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "model": model_summary,
    }
