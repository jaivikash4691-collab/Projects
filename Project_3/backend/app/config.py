"""Application configuration and filesystem paths for VANTA SENSE backend."""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent

MODEL_PATH = Path(os.getenv("VANTA_MODEL_PATH", str(BACKEND_DIR / "saved_models" / "sentiment_model.joblib")))
METRICS_PATH = Path(os.getenv("VANTA_METRICS_PATH", str(BACKEND_DIR / "saved_models" / "model_metrics.json")))
HISTORY_DB_PATH = Path(os.getenv("VANTA_HISTORY_DB_PATH", str(BACKEND_DIR / "vanta_history.db")))
REPORTS_DIR = Path(os.getenv("VANTA_REPORTS_DIR", str(PROJECT_ROOT / "reports")))

MAX_REVIEW_CHARS = int(os.getenv("VANTA_MAX_REVIEW_CHARS", "15000"))
MAX_BATCH_REVIEWS = int(os.getenv("VANTA_MAX_BATCH_REVIEWS", "2000"))
MAX_UPLOAD_BYTES = int(os.getenv("VANTA_MAX_UPLOAD_BYTES", str(5 * 1024 * 1024)))  # 5 MB

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "VANTA_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]
