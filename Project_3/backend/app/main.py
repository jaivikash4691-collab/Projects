"""FastAPI application entrypoint for VANTA SENSE."""

from __future__ import annotations

import logging
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Ensure `backend/` is importable regardless of working directory.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import CORS_ORIGINS  # noqa: E402
from app.routes import health, history, model, predict  # noqa: E402
from app.services.history_service import history_service  # noqa: E402
from app.services.model_service import model_service  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("vanta_sense")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.started_at = time.time()
    try:
        history_service.initialize()
        logger.info("SQLite prediction history store initialized at %s", history_service.db_path)
    except Exception as exc:
        logger.warning("SQLite history store initialization failed (non-fatal): %s", exc)

    try:
        model_service.load()
        logger.info("Loaded trained ML pipeline from %s", model_service.model_path)
    except Exception as exc:
        logger.error("Failed to load trained ML pipeline: %s", exc)

    yield


app = FastAPI(
    title="VANTA SENSE API",
    description="Real-time Amazon Product Review Sentiment Classification API powered by TF-IDF & Scikit-learn.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = jsonable_encoder(exc.errors())
    first_msg = errors[0].get("msg", "Invalid request payload.") if errors else "Invalid request payload."
    # Strip Pydantic "Value error, " prefix for clean user-facing API responses.
    clean_msg = first_msg.replace("Value error, ", "", 1)
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": clean_msg, "errors": errors},
    )


app.include_router(health.router, prefix="/api")
app.include_router(predict.router, prefix="/api")
app.include_router(model.router, prefix="/api")
app.include_router(history.router, prefix="/api")


@app.get("/")
def root() -> dict:
    return {
        "name": "VANTA SENSE",
        "tagline": "Understand Every Review. Discover Every Sentiment.",
        "docs_url": "/docs",
        "health_url": "/api/health",
    }
