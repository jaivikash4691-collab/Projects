"""End-to-end training script for VANTA SENSE Amazon Review Sentiment Classification.

Pipeline steps:
1. Acquire balanced sample from HuggingFace `fancyzhx/amazon_polarity` (configurable size).
2. Inspect, clean, normalize, deduplicate, and validate reviews (preserving negations).
3. Perform stratified 80:20 train/test split BEFORE any TF-IDF fitting (zero data leakage).
4. Fit TF-IDF + Logistic Regression primary pipeline + benchmark MultinomialNB & Calibrated LinearSVC.
5. Evaluate all models on the unseen test split, export evaluation JSON and plots.
6. Serialize the deployed Scikit-learn Pipeline (`TfidfVectorizer` + Classifier) with Joblib.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

# Allow running directly as `python training/train.py` from `backend/`.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from training.acquire_dataset import acquire_amazon_polarity_sample  # noqa: E402
from training.evaluate import (  # noqa: E402
    REPORTS_DIR,
    evaluate_pipeline,
    extract_top_tfidf_features,
    save_class_distribution_plot,
    save_confusion_matrix_plot,
    save_model_comparison_plot,
)
from training.preprocess import preprocess_reviews_dataframe  # noqa: E402

SAVED_MODELS_DIR = BACKEND_DIR / "saved_models"
MODEL_ARTIFACT_PATH = SAVED_MODELS_DIR / "sentiment_model.joblib"
METRICS_ARTIFACT_PATH = SAVED_MODELS_DIR / "model_metrics.json"


def build_tfidf_vectorizer(
    max_features: int = 10000,
    ngram_range: tuple[int, int] = (1, 2),
    min_df: int = 3,
    max_df: float = 0.9,
) -> TfidfVectorizer:
    """Create configured TfidfVectorizer that preserves negation terms."""
    return TfidfVectorizer(
        max_features=max_features,
        ngram_range=ngram_range,
        min_df=min_df,
        max_df=max_df,
        lowercase=True,
        sublinear_tf=True,
        # Preserve single-char/apostrophe-aware words and do not drop stop words like 'not'/'never'/'no'.
        stop_words=None,
        token_pattern=r"(?u)\b[a-zA-Z0-9']{2,}\b",
    )


def train_and_evaluate(
    sample_size: int = 40000,
    random_state: int = 42,
    max_features: int = 10000,
    min_df: int = 3,
    max_df: float = 0.9,
    force_download: bool = False,
) -> dict[str, Any]:
    """Run full acquisition, preprocessing, training, evaluation, and serialization."""
    overall_start = time.perf_counter()

    # 1. Acquire raw dataset sample.
    raw_df, dataset_metadata = acquire_amazon_polarity_sample(
        sample_size=sample_size,
        seed=random_state,
        force_download=force_download,
    )

    # 2. Preprocess & clean data.
    cleaned_df, preprocessing_report = preprocess_reviews_dataframe(
        raw_df=raw_df,
        seed=random_state,
        balance_classes=True,
        demo_sample_size=2000,
        save_demo_csv=True,
    )

    X = cleaned_df["cleaned_text"].to_numpy()
    y = cleaned_df["label"].to_numpy()

    # 3. Stratified 80:20 split BEFORE fitting TF-IDF to prevent data leakage.
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        stratify=y,
        random_state=random_state,
    )

    split_summary = {
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test)),
        "train_ratio": 0.80,
        "test_ratio": 0.20,
        "stratified": True,
        "random_state": random_state,
        "train": {
            "NEGATIVE": int((y_train == 0).sum()),
            "POSITIVE": int((y_train == 1).sum()),
        },
        "test": {
            "NEGATIVE": int((y_test == 0).sum()),
            "POSITIVE": int((y_test == 1).sum()),
        },
    }

    # 4. Define candidate Scikit-learn pipelines.
    candidates = [
        (
            "logistic_regression",
            "Logistic Regression (TF-IDF)",
            Pipeline([
                ("tfidf", build_tfidf_vectorizer(max_features=max_features, min_df=min_df, max_df=max_df)),
                ("classifier", LogisticRegression(C=1.0, max_iter=1000, solver="lbfgs", random_state=random_state)),
            ]),
        ),
        (
            "multinomial_nb",
            "Multinomial Naive Bayes (TF-IDF)",
            Pipeline([
                ("tfidf", build_tfidf_vectorizer(max_features=max_features, min_df=min_df, max_df=max_df)),
                ("classifier", MultinomialNB(alpha=1.0)),
            ]),
        ),
        (
            "calibrated_linear_svc",
            "Calibrated Linear SVC (TF-IDF)",
            Pipeline([
                ("tfidf", build_tfidf_vectorizer(max_features=max_features, min_df=min_df, max_df=max_df)),
                (
                    "classifier",
                    CalibratedClassifierCV(
                        estimator=LinearSVC(C=1.0, max_iter=3000, random_state=random_state),
                        cv=3,
                        method="sigmoid",
                    ),
                ),
            ]),
        ),
    ]

    trained_pipelines: dict[str, Pipeline] = {}
    comparison_results: list[dict[str, Any]] = []

    for key, display_name, pipe in candidates:
        print(f"[train] Fitting {display_name} on {len(X_train):,} training reviews...")
        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        fit_secs = time.perf_counter() - t0

        metrics = evaluate_pipeline(key, pipe, X_test, y_test, fit_secs)
        metrics["display_name"] = display_name
        trained_pipelines[key] = pipe
        comparison_results.append(metrics)
        print(
            f"[eval]  {display_name}: Accuracy={metrics['accuracy']:.4f}, "
            f"Precision={metrics['precision']:.4f}, Recall={metrics['recall']:.4f}, "
            f"F1={metrics['f1_score']:.4f}, ROC-AUC={metrics['roc_auc']:.4f}"
        )

    # Select primary deployed model: Logistic Regression (unless another beats it by > 1.5% F1,
    # keeping native calibrated log-odds probabilities and linear interpretability).
    lr_metrics = next(m for m in comparison_results if m["model_key"] == "logistic_regression")
    best_by_f1 = max(comparison_results, key=lambda m: m["f1_score"])

    if best_by_f1["model_key"] != "logistic_regression" and (
        best_by_f1["f1_score"] - lr_metrics["f1_score"] > 0.015
    ):
        deployed_key = best_by_f1["model_key"]
        selection_rationale = (
            f"{best_by_f1['display_name']} outperformed Logistic Regression by more than 1.5% F1 "
            f"while supporting calibrated probability output."
        )
    else:
        deployed_key = "logistic_regression"
        selection_rationale = (
            "Logistic Regression selected as the primary deployed model: achieves top-tier or "
            "near-best accuracy/F1 with native well-calibrated class probabilities (`predict_proba`), "
            "fast inference, and direct linear feature weights for transparent explainability."
        )

    deployed_pipeline = trained_pipelines[deployed_key]
    deployed_metrics = next(m for m in comparison_results if m["model_key"] == deployed_key)
    vocab_size = int(len(deployed_pipeline.named_steps["tfidf"].vocabulary_))

    # Extract top learned n-grams from Logistic Regression for educational & explainability display.
    top_features = extract_top_tfidf_features(trained_pipelines["logistic_regression"], top_n=18)

    # 5. Generate evaluation plots.
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    save_confusion_matrix_plot(
        deployed_metrics["confusion_matrix"]["matrix"],
        deployed_metrics["display_name"],
        REPORTS_DIR / "confusion_matrix.png",
    )
    save_class_distribution_plot(
        {
            "NEGATIVE": preprocessing_report["final_class_distribution"]["NEGATIVE"],
            "POSITIVE": preprocessing_report["final_class_distribution"]["POSITIVE"],
        },
        split_summary,
        REPORTS_DIR / "class_distribution.png",
    )
    save_model_comparison_plot(comparison_results, REPORTS_DIR / "model_comparison.png")

    # 6. Serialize complete Scikit-learn Pipeline (`TfidfVectorizer` + Classifier) with Joblib.
    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(deployed_pipeline, MODEL_ARTIFACT_PATH, compress=3)
    model_size_mb = round(MODEL_ARTIFACT_PATH.stat().st_size / (1024 * 1024), 3)

    total_duration = round(time.perf_counter() - overall_start, 2)

    artifact_report: dict[str, Any] = {
        "model_name": "VANTA SENSE Sentiment Classifier",
        "model_version": "1.0.0",
        "deployed_model_key": deployed_key,
        "deployed_model_name": deployed_metrics["display_name"],
        "selection_rationale": selection_rationale,
        "best_benchmark_model": best_by_f1["display_name"],
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "total_pipeline_duration_seconds": total_duration,
        "environment": {
            "python_version": sys.version.split()[0],
            "scikit_learn_version": sklearn.__version__,
        },
        "dataset": dataset_metadata,
        "preprocessing": preprocessing_report,
        "split": split_summary,
        "feature_extraction": {
            "method": "TF-IDF Vectorization (TfidfVectorizer)",
            "max_features": max_features,
            "actual_vocabulary_size": vocab_size,
            "ngram_range": [1, 2],
            "min_df": min_df,
            "max_df": max_df,
            "sublinear_tf": True,
            "lowercase": True,
            "stop_words_removed": False,
            "negation_preservation_note": "Stop words are intentionally retained so negation bigrams such as 'not good', 'never worked', and 'no problem' are preserved.",
            "data_leakage_prevention": "TfidfVectorizer is fitted exclusively inside the pipeline on the 80% training split after stratified train_test_split.",
        },
        "classifier_config": {
            "algorithm": deployed_metrics["display_name"],
            "hyperparameters": {
                "C": 1.0,
                "max_iter": 1000,
                "solver": "lbfgs",
                "random_state": random_state,
            }
            if deployed_key == "logistic_regression"
            else {"random_state": random_state},
        },
        "evaluation": {
            "accuracy": deployed_metrics["accuracy"],
            "precision": deployed_metrics["precision"],
            "recall": deployed_metrics["recall"],
            "f1_score": deployed_metrics["f1_score"],
            "roc_auc": deployed_metrics["roc_auc"],
            "positive_class_metrics": {
                "precision": deployed_metrics["positive_precision"],
                "recall": deployed_metrics["positive_recall"],
                "f1_score": deployed_metrics["positive_f1"],
            },
            "negative_class_metrics": {
                "precision": deployed_metrics["negative_precision"],
                "recall": deployed_metrics["negative_recall"],
                "f1_score": deployed_metrics["negative_f1"],
            },
            "confusion_matrix": deployed_metrics["confusion_matrix"],
            "classification_report": deployed_metrics["classification_report"],
            "fit_time_seconds": deployed_metrics["fit_time_seconds"],
            "eval_time_seconds": deployed_metrics["eval_time_seconds"],
        },
        "model_comparison": [
            {
                "model_key": m["model_key"],
                "display_name": m["display_name"],
                "accuracy": m["accuracy"],
                "precision": m["precision"],
                "recall": m["recall"],
                "f1_score": m["f1_score"],
                "roc_auc": m["roc_auc"],
                "fit_time_seconds": m["fit_time_seconds"],
                "supports_predict_proba": m["supports_predict_proba"],
                "is_deployed": m["model_key"] == deployed_key,
            }
            for m in comparison_results
        ],
        "top_features": top_features,
        "artifacts": {
            "model_path": str(MODEL_ARTIFACT_PATH.relative_to(BACKEND_DIR.parent)),
            "model_size_mb": model_size_mb,
            "metrics_path": str(METRICS_ARTIFACT_PATH.relative_to(BACKEND_DIR.parent)),
            "plots": [
                "reports/confusion_matrix.png",
                "reports/class_distribution.png",
                "reports/model_comparison.png",
            ],
        },
    }

    with open(METRICS_ARTIFACT_PATH, "w", encoding="utf-8") as f:
        json.dump(artifact_report, f, indent=2)

    print(f"[train] Serialized pipeline to {MODEL_ARTIFACT_PATH} ({model_size_mb} MB)")
    print(f"[train] Saved evaluation metrics to {METRICS_ARTIFACT_PATH}")
    return artifact_report


def main() -> None:
    parser = argparse.ArgumentParser(description="Train VANTA SENSE sentiment classification pipeline.")
    parser.add_argument("--sample-size", type=int, default=40000, help="Total sample size from Amazon Polarity")
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    parser.add_argument("--max-features", type=int, default=10000, help="TF-IDF max vocabulary size")
    parser.add_argument("--min-df", type=int, default=3, help="TF-IDF min document frequency")
    parser.add_argument("--max-df", type=float, default=0.9, help="TF-IDF max document frequency")
    parser.add_argument("--force-download", action="store_true", help="Re-download raw sample from HuggingFace")
    args = parser.parse_args()

    train_and_evaluate(
        sample_size=args.sample_size,
        random_state=args.seed,
        max_features=args.max_features,
        min_df=args.min_df,
        max_df=args.max_df,
        force_download=args.force_download,
    )


if __name__ == "__main__":
    main()
