"""Automated ML pipeline & inference tests for VANTA SENSE."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib
import pandas as pd
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import METRICS_PATH, MODEL_PATH  # noqa: E402
from app.services.model_service import InvalidReviewContentError, SentimentModelService  # noqa: E402
from training.preprocess import preprocess_reviews_dataframe  # noqa: E402
from training.text_cleaner import clean_review_text, is_valid_review_text  # noqa: E402


def test_text_cleaner_preserves_negations_and_strips_noise() -> None:
    raw = '<p>Visit https://example.com/item?id=123 &amp; see why it is NOT good and NEVER worked!</p>'
    cleaned = clean_review_text(raw)
    assert "https://" not in cleaned
    assert "<p>" not in cleaned
    assert "&amp;" not in cleaned
    assert "not" in cleaned
    assert "never" in cleaned
    assert is_valid_review_text(cleaned)


def test_text_cleaner_handles_empty_and_invalid() -> None:
    assert clean_review_text(None) == ""
    assert clean_review_text("   ") == ""
    assert not is_valid_review_text(clean_review_text("https://amazon.com/test"))
    assert not is_valid_review_text(clean_review_text("!!! ??? 123"))


def test_preprocess_dataframe_deduplicates_and_cleans() -> None:
    df = pd.DataFrame([
        {"title": "Great", "content": "<b>Amazing</b> headphone sound quality!", "label": 1},
        {"title": "Great", "content": "Amazing headphone sound quality!", "label": 1},  # duplicate after clean
        {"title": "Bad", "content": "Terrible plastic, did not work at all.", "label": 0},
        {"title": "", "content": "", "label": 0},  # empty
        {"title": "Invalid", "content": "Some review", "label": 99},  # invalid label
    ])
    cleaned_df, report = preprocess_reviews_dataframe(df, seed=42, balance_classes=True, save_demo_csv=False)
    assert len(cleaned_df) == 2
    assert report["duplicate_reviews_removed"] == 1
    assert report["invalid_label_rows_removed"] == 1
    assert report["empty_raw_rows_removed"] == 1
    assert set(cleaned_df["label"].tolist()) == {0, 1}


def test_saved_model_and_metrics_exist_and_valid() -> None:
    assert MODEL_PATH.exists(), f"Missing trained model artifact at {MODEL_PATH}"
    assert METRICS_PATH.exists(), f"Missing metrics JSON at {METRICS_PATH}"

    pipeline = joblib.load(MODEL_PATH)
    assert "tfidf" in pipeline.named_steps
    assert "classifier" in pipeline.named_steps

    with open(METRICS_PATH, "r", encoding="utf-8") as f:
        metrics = json.load(f)

    ev = metrics["evaluation"]
    assert 0.70 <= ev["accuracy"] <= 1.0
    assert 0.70 <= ev["precision"] <= 1.0
    assert 0.70 <= ev["recall"] <= 1.0
    assert 0.70 <= ev["f1_score"] <= 1.0
    cm = ev["confusion_matrix"]["matrix"]
    assert len(cm) == 2 and len(cm[0]) == 2


def test_model_service_predictions_across_scenarios() -> None:
    svc = SentimentModelService(model_path=MODEL_PATH, metrics_path=METRICS_PATH)
    svc.load()

    pos = svc.predict_single(
        "Absolutely love these wireless earbuds! Crystal clear audio, solid bass, and comfortable all day."
    )
    assert pos["sentiment"] == "POSITIVE"
    assert pos["predicted_class"] == 1
    assert pos["positive_probability"] > pos["negative_probability"]
    assert abs((pos["positive_probability"] + pos["negative_probability"]) - 1.0) < 0.01

    neg = svc.predict_single(
        "Complete waste of money. Stopped charging after two days and customer support refused to help."
    )
    assert neg["sentiment"] == "NEGATIVE"
    assert neg["predicted_class"] == 0
    assert neg["negative_probability"] > neg["positive_probability"]

    negation = svc.predict_single(
        "Not good at all. Never worked as advertised and has no durability whatsoever."
    )
    assert negation["sentiment"] == "NEGATIVE"

    short = svc.predict_single("Great product!")
    assert short["sentiment"] == "POSITIVE"

    long_review = "This coffee maker exceeds expectations with fast heating and consistent brew flavor. " * 20
    long_res = svc.predict_single(long_review)
    assert long_res["sentiment"] == "POSITIVE"

    special = svc.predict_single("★★★★★ Best purchase ever!! 100% worth it — amazing value :)")
    assert special["sentiment"] == "POSITIVE"

    with pytest.raises(InvalidReviewContentError):
        svc.predict_single("!!! $$$ 12345")
