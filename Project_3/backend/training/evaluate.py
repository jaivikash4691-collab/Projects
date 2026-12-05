"""Model evaluation metrics and visualization generator for VANTA SENSE."""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline

PROJECT_ROOT = Path(__file__).resolve().parents[2]
REPORTS_DIR = PROJECT_ROOT / "reports"

# Apply a clean dark palette aligned with the VANTA SENSE design system.
plt.rcParams.update({
    "figure.facecolor": "#080808",
    "axes.facecolor": "#121212",
    "axes.edgecolor": "#292929",
    "axes.labelcolor": "#F5F5F5",
    "text.color": "#F5F5F5",
    "xtick.color": "#A1A1AA",
    "ytick.color": "#A1A1AA",
    "grid.color": "#292929",
    "font.family": "DejaVu Sans",
})


def evaluate_pipeline(
    name: str,
    pipeline: Pipeline,
    X_test: list[str] | np.ndarray,
    y_test: np.ndarray,
    fit_time_seconds: float,
) -> dict[str, Any]:
    """Evaluate a fitted Scikit-learn text classification pipeline on unseen test data."""
    t0 = time.perf_counter()
    y_pred = pipeline.predict(X_test)
    if hasattr(pipeline, "predict_proba"):
        y_prob = pipeline.predict_proba(X_test)[:, 1]
        roc_auc = float(roc_auc_score(y_test, y_prob))
    elif hasattr(pipeline, "decision_function"):
        scores = pipeline.decision_function(X_test)
        roc_auc = float(roc_auc_score(y_test, scores))
    else:
        roc_auc = 0.0
    eval_time = time.perf_counter() - t0

    cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))
    report = classification_report(
        y_test,
        y_pred,
        labels=[0, 1],
        target_names=["NEGATIVE", "POSITIVE"],
        output_dict=True,
        zero_division=0,
    )

    return {
        "model_key": name,
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "positive_precision": round(float(precision_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
        "positive_recall": round(float(recall_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
        "positive_f1": round(float(f1_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
        "negative_precision": round(float(precision_score(y_test, y_pred, pos_label=0, zero_division=0)), 4),
        "negative_recall": round(float(recall_score(y_test, y_pred, pos_label=0, zero_division=0)), 4),
        "negative_f1": round(float(f1_score(y_test, y_pred, pos_label=0, zero_division=0)), 4),
        "roc_auc": round(roc_auc, 4),
        "confusion_matrix": {
            "labels": ["NEGATIVE", "POSITIVE"],
            "matrix": [[tn, fp], [fn, tp]],
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
        },
        "classification_report": report,
        "fit_time_seconds": round(float(fit_time_seconds), 3),
        "eval_time_seconds": round(float(eval_time), 3),
        "supports_predict_proba": bool(hasattr(pipeline, "predict_proba")),
    }


def extract_top_tfidf_features(pipeline: Pipeline, top_n: int = 20) -> dict[str, list[dict[str, Any]]]:
    """Extract highest-weighted positive and negative n-grams when classifier exposes linear coef_."""
    tfidf = pipeline.named_steps.get("tfidf")
    clf = pipeline.named_steps.get("classifier")
    if tfidf is None or clf is None or not hasattr(clf, "coef_"):
        return {"positive": [], "negative": []}

    feature_names = tfidf.get_feature_names_out()
    coefs = clf.coef_[0]
    top_pos_idx = np.argsort(coefs)[-top_n:][::-1]
    top_neg_idx = np.argsort(coefs)[:top_n]

    return {
        "positive": [
            {"term": str(feature_names[i]), "weight": round(float(coefs[i]), 4)}
            for i in top_pos_idx
        ],
        "negative": [
            {"term": str(feature_names[i]), "weight": round(float(coefs[i]), 4)}
            for i in top_neg_idx
        ],
    }


def save_confusion_matrix_plot(cm_matrix: list[list[int]], model_label: str, out_path: Path) -> None:
    """Render and save a confusion matrix heatmap."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    arr = np.array(cm_matrix)
    total = arr.sum()
    annot = np.array([
        [f"{val:,}\n({(val / total * 100):.1f}%)" for val in row]
        for row in arr
    ])

    fig, ax = plt.subplots(figsize=(6.5, 5.5), dpi=160)
    cmap = sns.dark_palette("#E50935", as_cmap=True)
    sns.heatmap(
        arr,
        annot=annot,
        fmt="",
        cmap=cmap,
        cbar=True,
        linewidths=1.5,
        linecolor="#292929",
        xticklabels=["NEGATIVE (0)", "POSITIVE (1)"],
        yticklabels=["NEGATIVE (0)", "POSITIVE (1)"],
        ax=ax,
        annot_kws={"size": 12, "weight": "bold", "color": "#F5F5F5"},
    )
    ax.set_title(f"Confusion Matrix — {model_label}", fontsize=13, fontweight="bold", pad=14, color="#F5F5F5")
    ax.set_xlabel("Predicted Label", fontsize=11, labelpad=10)
    ax.set_ylabel("True Label", fontsize=11, labelpad=10)
    plt.tight_layout()
    fig.savefig(out_path, facecolor="#080808")
    plt.close(fig)


def save_class_distribution_plot(
    class_counts: dict[str, int],
    split_counts: dict[str, dict[str, int]],
    out_path: Path,
) -> None:
    """Render and save dataset class distribution and train/test split visualization."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.5), dpi=160)

    labels = ["NEGATIVE (0)", "POSITIVE (1)"]
    counts = [class_counts.get("NEGATIVE", 0), class_counts.get("POSITIVE", 0)]
    colors = ["#E50935", "#22C55E"]

    bars1 = ax1.bar(labels, counts, color=colors, width=0.52, edgecolor="#292929", linewidth=1.2)
    ax1.set_title("Cleaned Dataset Class Balance", fontsize=12, fontweight="bold", pad=12)
    ax1.set_ylabel("Review Count")
    ax1.grid(axis="y", alpha=0.25)
    for bar, val in zip(bars1, counts):
        ax1.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height() + max(counts) * 0.02,
            f"{val:,}",
            ha="center",
            va="bottom",
            fontsize=10,
            fontweight="bold",
        )
    ax1.set_ylim(0, max(counts) * 1.18 if counts else 10)

    train_neg = split_counts["train"]["NEGATIVE"]
    train_pos = split_counts["train"]["POSITIVE"]
    test_neg = split_counts["test"]["NEGATIVE"]
    test_pos = split_counts["test"]["POSITIVE"]
    x = np.arange(2)
    width = 0.34
    ax2.bar(x - width / 2, [train_neg, train_pos], width, label="Train (80%)", color="#E50935")
    ax2.bar(x + width / 2, [test_neg, test_pos], width, label="Test (20%)", color="#FF4D6D")
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels)
    ax2.set_title("Stratified 80:20 Split", fontsize=12, fontweight="bold", pad=12)
    ax2.set_ylabel("Review Count")
    ax2.grid(axis="y", alpha=0.25)
    ax2.legend(facecolor="#121212", edgecolor="#292929", labelcolor="#F5F5F5")

    plt.tight_layout()
    fig.savefig(out_path, facecolor="#080808")
    plt.close(fig)


def save_model_comparison_plot(comparison_rows: list[dict[str, Any]], out_path: Path) -> None:
    """Render and save multi-model comparison grouped bar chart."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    names = [row["display_name"] for row in comparison_rows]
    metrics = ["accuracy", "precision", "recall", "f1_score"]
    metric_labels = ["Accuracy", "Precision", "Recall", "F1-Score"]
    palette = ["#E50935", "#FF4D6D", "#F59E0B", "#22C55E"]

    x = np.arange(len(names))
    width = 0.18

    fig, ax = plt.subplots(figsize=(9.5, 4.8), dpi=160)
    for idx, (m_key, m_label, color) in enumerate(zip(metrics, metric_labels, palette)):
        vals = [row[m_key] * 100 for row in comparison_rows]
        offset = (idx - 1.5) * width
        bars = ax.bar(x + offset, vals, width, label=m_label, color=color)
        for bar, v in zip(bars, vals):
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                bar.get_height() + 0.4,
                f"{v:.1f}%",
                ha="center",
                va="bottom",
                fontsize=8,
            )

    ax.set_xticks(x)
    ax.set_xticklabels(names, fontsize=10, fontweight="bold")
    ax.set_ylim(max(0, min(r["accuracy"] * 100 for r in comparison_rows) - 10), 102)
    ax.set_ylabel("Score (%)")
    ax.set_title("Classifier Benchmark Comparison (20% Unseen Stratified Test Set)", fontsize=12, fontweight="bold", pad=12)
    ax.grid(axis="y", alpha=0.25)
    ax.legend(facecolor="#121212", edgecolor="#292929", labelcolor="#F5F5F5", ncol=4, loc="lower right")
    plt.tight_layout()
    fig.savefig(out_path, facecolor="#080808")
    plt.close(fig)
