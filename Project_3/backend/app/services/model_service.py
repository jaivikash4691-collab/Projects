"""Model loading, validation, and ML inference service for VANTA SENSE."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from app.config import METRICS_PATH, MODEL_PATH
from training.text_cleaner import clean_review_text, is_valid_review_text


class ModelNotLoadedError(RuntimeError):
    """Raised when inference is requested while the trained pipeline artifact is unavailable."""


class InvalidReviewContentError(ValueError):
    """Raised when input text contains no meaningful alphabetic signal after normalization."""


class SentimentModelService:
    """Singleton-style service managing the serialized Scikit-learn Pipeline and metrics."""

    def __init__(
        self,
        model_path: Path = MODEL_PATH,
        metrics_path: Path = METRICS_PATH,
    ) -> None:
        self.model_path = model_path
        self.metrics_path = metrics_path
        self.pipeline = None
        self.metrics: dict[str, Any] | None = None
        self.loaded_at: float | None = None

    def load(self) -> None:
        """Load the Joblib pipeline and training evaluation JSON from disk."""
        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Trained model artifact not found at '{self.model_path}'. "
                "Run `python backend/training/train.py` first."
            )
        self.pipeline = joblib.load(self.model_path)

        if self.metrics_path.exists():
            with open(self.metrics_path, "r", encoding="utf-8") as f:
                self.metrics = json.load(f)
        else:
            self.metrics = None

        self.loaded_at = time.time()

    @property
    def is_loaded(self) -> bool:
        return self.pipeline is not None

    def get_model_summary(self) -> dict[str, Any]:
        """Return lightweight model metadata attached to prediction responses."""
        if not self.is_loaded:
            raise ModelNotLoadedError("Sentiment model pipeline is not loaded.")

        tfidf = self.pipeline.named_steps.get("tfidf")
        vocab_size = int(len(tfidf.vocabulary_)) if tfidf is not None and hasattr(tfidf, "vocabulary_") else 0

        if self.metrics:
            return {
                "model_name": self.metrics.get("model_name", "VANTA SENSE Sentiment Classifier"),
                "algorithm": self.metrics.get("deployed_model_name", "Logistic Regression (TF-IDF)"),
                "version": self.metrics.get("model_version", "1.0.0"),
                "vocabulary_size": vocab_size,
            }

        clf_name = type(self.pipeline.named_steps.get("classifier")).__name__
        return {
            "model_name": "VANTA SENSE Sentiment Classifier",
            "algorithm": f"{clf_name} (TF-IDF)",
            "version": "1.0.0",
            "vocabulary_size": vocab_size,
        }

    def get_metrics(self) -> dict[str, Any]:
        """Return the real persisted model evaluation report."""
        if self.metrics is None:
            if self.metrics_path.exists():
                with open(self.metrics_path, "r", encoding="utf-8") as f:
                    self.metrics = json.load(f)
            else:
                raise FileNotFoundError(
                    f"Evaluation metrics file not found at '{self.metrics_path}'. "
                    "Run `python backend/training/train.py` first."
                )
        return self.metrics

    def get_model_info(self) -> dict[str, Any]:
        """Return detailed educational and technical information about the loaded ML pipeline."""
        summary = self.get_model_summary()
        metrics = self.get_metrics()
        tfidf = self.pipeline.named_steps.get("tfidf")
        clf = self.pipeline.named_steps.get("classifier")

        return {
            "summary": summary,
            "pipeline_steps": [
                {
                    "step": 1,
                    "name": "Text Normalization & Cleaning",
                    "component": "clean_review_text",
                    "description": "Unescapes HTML entities, strips HTML tags and URLs, lowercases text, normalizes whitespace, and intentionally preserves negation terms such as 'not', 'never', and 'no'.",
                },
                {
                    "step": 2,
                    "name": "TF-IDF Vectorization",
                    "component": type(tfidf).__name__ if tfidf is not None else "TfidfVectorizer",
                    "description": "Transforms normalized review text into a sparse sublinear TF-IDF unigram and bigram vector without data leakage.",
                    "parameters": {
                        "max_features": getattr(tfidf, "max_features", None),
                        "ngram_range": list(getattr(tfidf, "ngram_range", (1, 2))),
                        "min_df": getattr(tfidf, "min_df", None),
                        "max_df": getattr(tfidf, "max_df", None),
                        "sublinear_tf": getattr(tfidf, "sublinear_tf", None),
                        "vocabulary_size": summary["vocabulary_size"],
                    },
                },
                {
                    "step": 3,
                    "name": "Supervised Binary Classification",
                    "component": type(clf).__name__ if clf is not None else "LogisticRegression",
                    "description": "Estimates class log-odds and calibrated probabilities for NEGATIVE (0) and POSITIVE (1) product sentiment.",
                    "parameters": metrics.get("classifier_config", {}).get("hyperparameters", {}),
                },
            ],
            "dataset": metrics.get("dataset", {}),
            "preprocessing": metrics.get("preprocessing", {}),
            "split": metrics.get("split", {}),
            "feature_extraction": metrics.get("feature_extraction", {}),
            "selection_rationale": metrics.get("selection_rationale", ""),
            "top_features": metrics.get("top_features", {"positive": [], "negative": []}),
            "artifacts": metrics.get("artifacts", {}),
            "trained_at_utc": metrics.get("trained_at_utc"),
            "environment": metrics.get("environment", {}),
        }

    def _explain_single(self, cleaned_text: str, max_tokens: int = 8) -> list[dict[str, Any]]:
        """Compute actual TF-IDF x LogisticRegression feature contributions for a single review."""
        if not self.is_loaded:
            return []
        tfidf = self.pipeline.named_steps.get("tfidf")
        clf = self.pipeline.named_steps.get("classifier")
        if tfidf is None or clf is None or not hasattr(clf, "coef_"):
            return []

        vec = tfidf.transform([cleaned_text])
        indices = vec.nonzero()[1]
        if len(indices) == 0:
            return []

        feature_names = tfidf.get_feature_names_out()
        coefs = clf.coef_[0]

        contributions = []
        for idx in indices:
            tfidf_w = float(vec[0, idx])
            coef_w = float(coefs[idx])
            contrib = tfidf_w * coef_w
            contributions.append({
                "token": str(feature_names[idx]),
                "tfidf_weight": round(tfidf_w, 4),
                "model_coefficient": round(coef_w, 4),
                "contribution": round(contrib, 4),
                "direction": "POSITIVE" if contrib >= 0 else "NEGATIVE",
            })

        contributions.sort(key=lambda item: abs(item["contribution"]), reverse=True)
        return contributions[:max_tokens]

    def predict_single(self, raw_text: str) -> dict[str, Any]:
        """Run end-to-end preprocessing and classification on a single review."""
        if not self.is_loaded:
            raise ModelNotLoadedError("Sentiment model pipeline is not loaded.")

        t0 = time.perf_counter()
        cleaned = clean_review_text(raw_text)
        if not is_valid_review_text(cleaned, min_alpha_chars=2):
            raise InvalidReviewContentError(
                "Review must contain meaningful alphabetic words (not only numbers, URLs, or symbols)."
            )

        probs = self.pipeline.predict_proba([cleaned])[0]
        neg_prob = float(probs[0])
        pos_prob = float(probs[1])
        pred_class = 1 if pos_prob >= neg_prob else 0
        sentiment = "POSITIVE" if pred_class == 1 else "NEGATIVE"
        contributions = self._explain_single(cleaned)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        return {
            "review_text": raw_text.strip(),
            "cleaned_text": cleaned,
            "sentiment": sentiment,
            "predicted_class": pred_class,
            "positive_probability": round(pos_prob, 4),
            "negative_probability": round(neg_prob, 4),
            "processing_time_ms": elapsed_ms,
            "model_info": self.get_model_summary(),
            "token_contributions": contributions,
        }

    def predict_batch(self, raw_texts: list[str]) -> dict[str, Any]:
        """Run vectorized batch classification on multiple reviews."""
        if not self.is_loaded:
            raise ModelNotLoadedError("Sentiment model pipeline is not loaded.")

        t0 = time.perf_counter()
        cleaned_texts: list[str] = []
        for idx, raw in enumerate(raw_texts):
            cleaned = clean_review_text(raw)
            if not is_valid_review_text(cleaned, min_alpha_chars=2):
                raise InvalidReviewContentError(
                    f"Review at index {idx} contains no meaningful alphabetic words after cleaning."
                )
            cleaned_texts.append(cleaned)

        probs_matrix: np.ndarray = self.pipeline.predict_proba(cleaned_texts)
        results: list[dict[str, Any]] = []
        pos_count = 0
        neg_count = 0
        pos_prob_sum = 0.0

        for idx, (raw, probs) in enumerate(zip(raw_texts, probs_matrix)):
            neg_prob = float(probs[0])
            pos_prob = float(probs[1])
            pred_class = 1 if pos_prob >= neg_prob else 0
            sentiment = "POSITIVE" if pred_class == 1 else "NEGATIVE"
            if pred_class == 1:
                pos_count += 1
            else:
                neg_count += 1
            pos_prob_sum += pos_prob

            results.append({
                "index": idx,
                "review_text": raw.strip(),
                "sentiment": sentiment,
                "predicted_class": pred_class,
                "positive_probability": round(pos_prob, 4),
                "negative_probability": round(neg_prob, 4),
            })

        total = len(results)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        return {
            "results": results,
            "summary": {
                "total_reviews": total,
                "positive_count": pos_count,
                "negative_count": neg_count,
                "positive_percentage": round(100.0 * pos_count / total, 2) if total else 0.0,
                "negative_percentage": round(100.0 * neg_count / total, 2) if total else 0.0,
                "avg_positive_probability": round(pos_prob_sum / total, 4) if total else 0.0,
                "processing_time_ms": elapsed_ms,
            },
            "model_info": self.get_model_summary(),
        }


model_service = SentimentModelService()
