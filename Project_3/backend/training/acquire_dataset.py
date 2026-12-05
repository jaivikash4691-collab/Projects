"""Dataset acquisition script for VANTA SENSE.

Downloads a configurable, class-balanced sample from the HuggingFace
`fancyzhx/amazon_polarity` dataset (Apache-2.0 license) and saves it locally
as a Parquet file along with provenance metadata.
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
from datasets import load_dataset

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATASET_DIR = PROJECT_ROOT / "dataset"
DEFAULT_PARQUET_PATH = DATASET_DIR / "raw_amazon_polarity_sample.parquet"
METADATA_PATH = DATASET_DIR / "raw_sample_metadata.json"


def acquire_amazon_polarity_sample(
    sample_size: int = 40000,
    seed: int = 42,
    output_path: Path = DEFAULT_PARQUET_PATH,
    force_download: bool = False,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Stream and save a balanced sample of Amazon Polarity reviews.

    Args:
        sample_size: Total target reviews (half negative label=0, half positive label=1).
        seed: Random seed for reproducible shuffling within each stream buffer.
        output_path: Destination parquet path.
        force_download: Re-download even if output_path already exists with enough rows.

    Returns:
        Tuple of (raw_dataframe, provenance_metadata_dict).
    """
    DATASET_DIR.mkdir(parents=True, exist_ok=True)

    if output_path.exists() and not force_download and METADATA_PATH.exists():
        existing_df = pd.read_parquet(output_path)
        if len(existing_df) >= sample_size * 0.95:
            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                meta = json.load(f)
            if meta.get("requested_sample_size") == sample_size:
                print(f"[acquire_dataset] Using cached sample at {output_path} ({len(existing_df)} rows)")
                return existing_df, meta

    per_class_target = sample_size // 2
    # Stream with a shuffle buffer so reviews span diverse product categories rather than
    # adjacent rows in shard 0.
    print(
        f"[acquire_dataset] Streaming fancyzhx/amazon_polarity (target={sample_size}: "
        f"{per_class_target} negative, {per_class_target} positive)..."
    )
    stream = load_dataset("fancyzhx/amazon_polarity", split="train", streaming=True)
    shuffled_stream = stream.shuffle(seed=seed, buffer_size=25000)

    neg_rows: list[dict[str, Any]] = []
    pos_rows: list[dict[str, Any]] = []

    for row in shuffled_stream:
        label = int(row["label"])
        if label == 0 and len(neg_rows) < per_class_target:
            neg_rows.append({
                "title": row.get("title", ""),
                "content": row.get("content", ""),
                "label": 0,
            })
        elif label == 1 and len(pos_rows) < per_class_target:
            pos_rows.append({
                "title": row.get("title", ""),
                "content": row.get("content", ""),
                "label": 1,
            })

        if len(neg_rows) >= per_class_target and len(pos_rows) >= per_class_target:
            break

    df = pd.DataFrame(neg_rows + pos_rows)
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)
    df.to_parquet(output_path, index=False)

    metadata: dict[str, Any] = {
        "dataset_name": "Amazon Review Polarity (fancyzhx/amazon_polarity)",
        "source_url": "https://huggingface.co/datasets/fancyzhx/amazon_polarity",
        "original_authors": "Julian McAuley & Jure Leskovec (RecSys 2013); Polarity benchmark by Xiang Zhang, Junbo Zhao, Yann LeCun (NIPS 2015)",
        "license": "Apache License 2.0",
        "label_definition": {
            "0": "NEGATIVE (originally 1-star and 2-star Amazon product reviews)",
            "1": "POSITIVE (originally 4-star and 5-star Amazon product reviews)",
            "excluded": "3-star reviews are excluded as neutral in the upstream dataset construction",
        },
        "sampling_method": (
            f"Balanced streaming sample from the HuggingFace train split using shuffle buffer=25,000 "
            f"(seed={seed}), collecting {per_class_target} negative and {per_class_target} positive reviews."
        ),
        "requested_sample_size": sample_size,
        "acquired_rows": int(len(df)),
        "acquired_class_counts": {
            "negative_0": int((df["label"] == 0).sum()),
            "positive_1": int((df["label"] == 1).sum()),
        },
        "acquired_at_utc": datetime.now(timezone.utc).isoformat(),
        "raw_file": str(output_path.relative_to(PROJECT_ROOT)),
    }

    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"[acquire_dataset] Saved {len(df)} reviews to {output_path}")
    return df, metadata


def main() -> None:
    parser = argparse.ArgumentParser(description="Acquire balanced Amazon Polarity sample.")
    parser.add_argument("--sample-size", type=int, default=40000, help="Total sample size (20k-50k recommended)")
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    parser.add_argument("--force", action="store_true", help="Force fresh download")
    args = parser.parse_args()

    acquire_amazon_polarity_sample(
        sample_size=args.sample_size,
        seed=args.seed,
        force_download=args.force,
    )


if __name__ == "__main__":
    main()
