"""Data inspection and preprocessing pipeline for Amazon product reviews."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd

from training.text_cleaner import PRESERVED_NEGATIONS, clean_review_text, is_valid_review_text

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_DIR = PROJECT_ROOT / "dataset"
CLEANED_DEMO_SAMPLE_PATH = DATASET_DIR / "amazon_polarity_sample_cleaned.csv"


def combine_title_and_content(row: pd.Series) -> str:
    """Combine review title and body into a single unified text string."""
    title = row.get("title")
    content = row.get("content")
    title_str = title.strip() if isinstance(title, str) else ""
    content_str = content.strip() if isinstance(content, str) else ""
    if title_str and content_str:
        return f"{title_str}. {content_str}"
    return title_str or content_str


def preprocess_reviews_dataframe(
    raw_df: pd.DataFrame,
    seed: int = 42,
    balance_classes: bool = True,
    demo_sample_size: int = 2000,
    save_demo_csv: bool = True,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Clean, validate, deduplicate, and inspect a raw Amazon reviews DataFrame.

    Args:
        raw_df: Raw DataFrame with `title`, `content`, `label` (or `review_text`, `label`).
        seed: Random seed for class balancing & demonstration sampling.
        balance_classes: If True, downsample majority class post-dedup to keep 50/50 parity.
        demo_sample_size: Number of cleaned rows saved to CSV for inspection/Git.
        save_demo_csv: Whether to persist the cleaned demonstration CSV.

    Returns:
        Tuple of (cleaned_df, preprocessing_report_dict).
    """
    df = raw_df.copy()
    initial_rows = int(len(df))

    # Inspect nulls on raw columns before combining.
    missing_title = int(df["title"].isna().sum()) if "title" in df.columns else 0
    missing_content = int(df["content"].isna().sum()) if "content" in df.columns else 0
    missing_label = int(df["label"].isna().sum()) if "label" in df.columns else 0

    # Drop invalid or missing labels (only 0 and 1 are valid binary classes).
    df = df.dropna(subset=["label"]).copy()
    df["label"] = pd.to_numeric(df["label"], errors="coerce")
    df = df[df["label"].isin([0, 1])].copy()
    df["label"] = df["label"].astype(int)
    rows_after_label_filter = int(len(df))

    if "review_text" in df.columns and "content" not in df.columns:
        df["raw_text"] = df["review_text"].fillna("").astype(str)
    else:
        df["raw_text"] = df.apply(combine_title_and_content, axis=1)

    # Drop completely empty raw texts before cleaning.
    non_empty_mask = df["raw_text"].str.strip().astype(bool)
    empty_raw_removed = int((~non_empty_mask).sum())
    df = df[non_empty_mask].copy()

    # Apply deterministic NLP cleaning (preserving negation words).
    df["cleaned_text"] = df["raw_text"].apply(clean_review_text)

    # Remove invalid records (e.g., pure symbols, pure URLs, or fewer than 3 alpha chars).
    valid_mask = df["cleaned_text"].apply(is_valid_review_text)
    invalid_after_clean_removed = int((~valid_mask).sum())
    df = df[valid_mask].copy()

    # Remove exact duplicate reviews after normalization.
    before_dedup = int(len(df))
    df = df.drop_duplicates(subset=["cleaned_text"], keep="first").reset_index(drop=True)
    duplicates_removed = before_dedup - int(len(df))

    # Map integer labels to human-readable strings as well.
    df["sentiment"] = df["label"].map({0: "NEGATIVE", 1: "POSITIVE"})

    # Balance classes cleanly if deduplication shifted counts slightly.
    neg_count = int((df["label"] == 0).sum())
    pos_count = int((df["label"] == 1).sum())
    balanced_dropped = 0
    if balance_classes and neg_count != pos_count and min(neg_count, pos_count) > 0:
        min_count = min(neg_count, pos_count)
        df_neg = df[df["label"] == 0].sample(n=min_count, random_state=seed)
        df_pos = df[df["label"] == 1].sample(n=min_count, random_state=seed)
        balanced_dropped = int(len(df)) - (2 * min_count)
        df = pd.concat([df_neg, df_pos], ignore_index=True)
        df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    # Compute dataset quality statistics.
    word_counts = df["cleaned_text"].str.split().str.len()
    char_counts = df["cleaned_text"].str.len()
    negation_presence = int(
        df["cleaned_text"].str.contains(r"\b(?:not|never|no|don't|didn't|won't|cannot)\b", regex=True).sum()
    )

    final_neg = int((df["label"] == 0).sum())
    final_pos = int((df["label"] == 1).sum())

    if save_demo_csv:
        DATASET_DIR.mkdir(parents=True, exist_ok=True)
        actual_demo_n = min(demo_sample_size, len(df))
        half_demo = actual_demo_n // 2
        demo_neg = df[df["label"] == 0].head(half_demo)
        demo_pos = df[df["label"] == 1].head(half_demo)
        demo_df = pd.concat([demo_neg, demo_pos], ignore_index=True)
        demo_df = demo_df[["label", "sentiment", "raw_text", "cleaned_text"]].sample(
            frac=1.0, random_state=seed
        )
        demo_df.to_csv(CLEANED_DEMO_SAMPLE_PATH, index=False, encoding="utf-8")

    report: dict[str, Any] = {
        "initial_rows": initial_rows,
        "missing_values_detected": {
            "title": missing_title,
            "content": missing_content,
            "label": missing_label,
        },
        "invalid_label_rows_removed": initial_rows - rows_after_label_filter,
        "empty_raw_rows_removed": empty_raw_removed,
        "invalid_post_clean_removed": invalid_after_clean_removed,
        "duplicate_reviews_removed": duplicates_removed,
        "class_balance_trim_removed": balanced_dropped,
        "final_cleaned_rows": int(len(df)),
        "final_class_distribution": {
            "NEGATIVE": final_neg,
            "POSITIVE": final_pos,
            "negative_pct": round(100.0 * final_neg / len(df), 2) if len(df) else 0.0,
            "positive_pct": round(100.0 * final_pos / len(df), 2) if len(df) else 0.0,
        },
        "quality_metrics": {
            "avg_word_count": round(float(word_counts.mean()), 2) if len(df) else 0.0,
            "median_word_count": float(word_counts.median()) if len(df) else 0.0,
            "min_word_count": int(word_counts.min()) if len(df) else 0,
            "max_word_count": int(word_counts.max()) if len(df) else 0,
            "avg_char_length": round(float(char_counts.mean()), 2) if len(df) else 0.0,
            "reviews_with_preserved_negations": negation_presence,
            "preserved_negation_examples": sorted(list(PRESERVED_NEGATIONS))[:10],
        },
        "preprocessing_steps": [
            "Load raw Amazon Polarity records with Pandas",
            "Validate binary sentiment labels (0=NEGATIVE, 1=POSITIVE) and drop missing/invalid records",
            "Combine review title and review content into unified text",
            "Unescape HTML entities and strip HTML markup tags",
            "Remove HTTP/HTTPS/WWW URLs and control characters",
            "Lowercase text and normalize curly quotes while keeping contractions",
            "Normalize whitespace and drop non-alphabetic noise records",
            "Remove exact duplicate cleaned reviews",
            "Verify class balance and preserve negation terms (not, never, no, don't, cannot)",
        ],
        "cleaned_demo_sample_path": str(CLEANED_DEMO_SAMPLE_PATH.relative_to(PROJECT_ROOT)),
    }

    return df, report
