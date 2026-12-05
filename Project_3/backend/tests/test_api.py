"""FastAPI TestClient integration tests for all VANTA SENSE endpoints."""

from __future__ import annotations

import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import METRICS_PATH, MODEL_PATH  # noqa: E402
from app.main import app  # noqa: E402
from app.services.history_service import HistoryService  # noqa: E402
from app.routes import health as health_route, history as history_route, predict as predict_route  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create isolated TestClient with temporary SQLite DB so production history stays untouched."""
    temp_db = tmp_path / "test_history.db"
    test_history = HistoryService(db_path=temp_db)
    test_history.initialize()

    monkeypatch.setattr(predict_route, "history_service", test_history)
    monkeypatch.setattr(history_route, "history_service", test_history)
    monkeypatch.setattr(health_route, "history_service", test_history)

    assert MODEL_PATH.exists(), "Trained model must exist before running API tests"
    assert METRICS_PATH.exists(), "Metrics file must exist before running API tests"

    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["model_loaded"] is True
    assert body["database_connected"] is True
    assert body["model"]["vocabulary_size"] > 0


def test_predict_single_positive_and_negative(client: TestClient) -> None:
    pos_res = client.post(
        "/api/predict",
        json={"review_text": "Outstanding build quality, fast shipping, and works flawlessly out of the box!"},
    )
    assert pos_res.status_code == 200
    pos_data = pos_res.json()
    assert pos_data["sentiment"] == "POSITIVE"
    assert pos_data["predicted_class"] == 1
    assert pos_data["positive_probability"] > 0.5
    assert pos_data["processing_time_ms"] >= 0
    assert "model_info" in pos_data
    assert len(pos_data["token_contributions"]) > 0

    neg_res = client.post(
        "/api/predict",
        json={"review_text": "Terrible quality. Broke on the first day and smells like burnt plastic."},
    )
    assert neg_res.status_code == 200
    neg_data = neg_res.json()
    assert neg_data["sentiment"] == "NEGATIVE"
    assert neg_data["predicted_class"] == 0
    assert neg_data["negative_probability"] > 0.5


def test_predict_validation_errors(client: TestClient) -> None:
    empty_res = client.post("/api/predict", json={"review_text": "   "})
    assert empty_res.status_code == 422

    missing_res = client.post("/api/predict", json={})
    assert missing_res.status_code == 422

    oversized_res = client.post("/api/predict", json={"review_text": "a" * 20000})
    assert oversized_res.status_code == 422

    symbols_res = client.post("/api/predict", json={"review_text": "12345 !!! ???"})
    assert symbols_res.status_code == 400


def test_predict_batch_endpoint(client: TestClient) -> None:
    res = client.post(
        "/api/predict/batch",
        json={
            "reviews": [
                "Great keyboard, tactile keys and sturdy frame.",
                "Awful battery life, dies within one hour and overheats.",
            ]
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["summary"]["total_reviews"] == 2
    assert data["summary"]["positive_count"] == 1
    assert data["summary"]["negative_count"] == 1
    assert len(data["results"]) == 2


def test_predict_batch_empty_error(client: TestClient) -> None:
    res = client.post("/api/predict/batch", json={"reviews": []})
    assert res.status_code == 422


def test_csv_upload_analyze_and_errors(client: TestClient) -> None:
    csv_content = (
        "id,product_review\n"
        "1,\"Fantastic coffee grinder, super quiet and consistent.\"\n"
        "2,\"Defective motor out of the box, completely useless.\"\n"
        "3,\"   \"\n"
    )
    files = {"file": ("reviews.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    res = client.post("/api/analyze/upload", files=files, data={"column_name": "product_review"})
    assert res.status_code == 200
    data = res.json()
    assert data["selected_column"] == "product_review"
    assert data["skipped_empty_rows"] == 1
    assert data["summary"]["total_reviews"] == 2
    assert data["summary"]["positive_count"] == 1
    assert data["summary"]["negative_count"] == 1

    # Invalid file extension
    bad_ext = {"file": ("notes.txt", io.BytesIO(b"hello world"), "text/plain")}
    res_bad = client.post("/api/analyze/upload", files=bad_ext)
    assert res_bad.status_code == 400

    # Empty CSV
    empty_csv = {"file": ("empty.csv", io.BytesIO(b""), "text/csv")}
    res_empty = client.post("/api/analyze/upload", files=empty_csv)
    assert res_empty.status_code == 400

    # Missing selected column
    wrong_col = {"file": ("reviews.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    res_col = client.post("/api/analyze/upload", files=wrong_col, data={"column_name": "nonexistent"})
    assert res_col.status_code == 400

    # Auto-detect arbitrary text column + skip non-alphabetic rows (e.g. "5", "!!!") cleanly
    mixed_csv = (
        "item_id,rating,buyer_notes\n"
        "101,5,\"5\"\n"
        "102,5,\"Fantastic build quality and quick delivery.\"\n"
        "103,1,\"!!!\"\n"
        "104,1,\"Terrible product, stopped working immediately.\"\n"
    )
    mixed_files = {"file": ("mixed.csv", io.BytesIO(mixed_csv.encode("utf-8")), "text/csv")}
    res_mixed = client.post("/api/analyze/upload", files=mixed_files)
    assert res_mixed.status_code == 200
    mixed_data = res_mixed.json()
    assert mixed_data["selected_column"] == "buyer_notes"
    assert mixed_data["skipped_empty_rows"] == 2
    assert mixed_data["summary"]["total_reviews"] == 2

    # Explicitly selecting numeric-only column returns clear validation message
    numeric_files = {"file": ("mixed.csv", io.BytesIO(mixed_csv.encode("utf-8")), "text/csv")}
    res_num = client.post("/api/analyze/upload", files=numeric_files, data={"column_name": "rating"})
    assert res_num.status_code == 400
    assert "no readable review text" in res_num.json()["detail"].lower()


def test_model_metrics_and_info_endpoints(client: TestClient) -> None:
    m_res = client.get("/api/model/metrics")
    assert m_res.status_code == 200
    m_data = m_res.json()
    assert "evaluation" in m_data
    assert "model_comparison" in m_data
    assert len(m_data["model_comparison"]) >= 2

    i_res = client.get("/api/model/info")
    assert i_res.status_code == 200
    i_data = i_res.json()
    assert len(i_data["pipeline_steps"]) == 3
    assert "top_features" in i_data


def test_history_and_clear_endpoints(client: TestClient) -> None:
    client.post("/api/predict", json={"review_text": "Amazing product, five stars!"})
    client.post("/api/predict", json={"review_text": "Horrible product, broke immediately."})

    hist_res = client.get("/api/history")
    assert hist_res.status_code == 200
    hist = hist_res.json()
    assert hist["stats"]["total_analyzed"] == 2
    assert len(hist["items"]) == 2

    pos_only = client.get("/api/history", params={"sentiment": "POSITIVE"}).json()
    assert len(pos_only["items"]) == 1
    assert pos_only["items"][0]["sentiment"] == "POSITIVE"

    search_res = client.get("/api/history", params={"search": "immediately"}).json()
    assert len(search_res["items"]) == 1

    clr_res = client.post("/api/history/clear")
    assert clr_res.status_code == 200
    assert clr_res.json()["cleared"] is True
    assert clr_res.json()["deleted_count"] == 2

    after = client.get("/api/history").json()
    assert after["stats"]["total_analyzed"] == 0


def test_reports_plots_and_cors_env_var(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    import importlib
    import app.config as cfg
    import app.main as main_mod

    plot_res = client.get("/api/reports/confusion_matrix.png")
    assert plot_res.status_code == 200
    assert plot_res.headers["content-type"] == "image/png"

    missing_plot = client.get("/api/reports/unknown.png")
    assert missing_plot.status_code == 404

    monkeypatch.setenv("VANTA_CORS_ORIGINS", "https://vanta-sense-web.onrender.com/, https://custom.example.com")
    importlib.reload(cfg)
    importlib.reload(main_mod)
    assert "https://vanta-sense-web.onrender.com" in cfg.CORS_ORIGINS
    assert "https://custom.example.com" in cfg.CORS_ORIGINS

    with TestClient(main_mod.app) as cors_client:
        preflight = cors_client.options(
            "/api/predict",
            headers={
                "Origin": "https://vanta-sense-web.onrender.com",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "https://vanta-sense-web.onrender.com"

    # Restore default config module state
    monkeypatch.delenv("VANTA_CORS_ORIGINS", raising=False)
    importlib.reload(cfg)
    importlib.reload(main_mod)
