"""Model metrics, architecture info, and evaluation report plot endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.config import REPORTS_DIR
from app.services.model_service import ModelNotLoadedError, model_service

router = APIRouter(tags=["Model"])

ALLOWED_PLOTS = {
    "confusion_matrix.png",
    "class_distribution.png",
    "model_comparison.png",
}


@router.get("/model/metrics")
def get_model_metrics() -> dict:
    """Return actual model evaluation metrics generated during training."""
    try:
        return model_service.get_metrics()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/model/info")
def get_model_info() -> dict:
    """Return detailed ML architecture, preprocessing, TF-IDF config, and dataset documentation."""
    try:
        return model_service.get_model_info()
    except (ModelNotLoadedError, FileNotFoundError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/reports/{plot_name}")
def get_evaluation_plot(plot_name: str) -> FileResponse:
    """Serve whitelisted Matplotlib evaluation figures generated during training."""
    if plot_name not in ALLOWED_PLOTS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requested report plot not found.")
    plot_path = REPORTS_DIR / plot_name
    if not plot_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plot artifact has not been generated.")
    return FileResponse(path=plot_path, media_type="image/png")
