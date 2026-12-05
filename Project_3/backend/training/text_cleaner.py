"""Deterministic NLP text cleaning utilities for Amazon product reviews.

Preserves negation words (e.g., 'not', 'never', 'no', "don't", "can't") and
meaningful sentiment cues while removing HTML markup, URLs, control artifacts,
and irregular whitespace.
"""

from __future__ import annotations

import html
import re
from typing import Any

# Compile regex patterns once for high throughput in both training and API inference.
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_URL_RE = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
_ESCAPED_NEWLINE_RE = re.compile(r"\\n|\\r|\\t")
_DOUBLE_QUOTE_ESCAPE_RE = re.compile(r'""')
_CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f-\x9f]+")
_NON_WORD_PUNCT_RE = re.compile(r"[^\w\s'!?.,-]")
_MULTISPACE_RE = re.compile(r"\s+")

# Words that must never be stripped because they flip or intensify sentiment polarity.
PRESERVED_NEGATIONS = frozenset({
    "no",
    "not",
    "never",
    "nor",
    "neither",
    "none",
    "nobody",
    "nothing",
    "nowhere",
    "hardly",
    "scarcely",
    "barely",
    "cannot",
    "can't",
    "don't",
    "doesn't",
    "didn't",
    "won't",
    "wouldn't",
    "shouldn't",
    "couldn't",
    "isn't",
    "aren't",
    "wasn't",
    "weren't",
    "haven't",
    "hasn't",
    "hadn't",
})


def clean_review_text(text: Any) -> str:
    """Clean and normalize raw product review text for TF-IDF feature extraction.

    Args:
        text: Raw review string or arbitrary value.

    Returns:
        Normalized lowercase string with HTML tags, URLs, and extra whitespace removed,
        while preserving sentiment-bearing words and negation structures.
    """
    if text is None or not isinstance(text, str):
        return ""

    cleaned = html.unescape(text)
    # Normalize curly quotes/apostrophes so contractions stay intact.
    cleaned = cleaned.replace("\u2019", "'").replace("\u2018", "'")
    cleaned = cleaned.replace("\u201c", '"').replace("\u201d", '"')
    cleaned = _ESCAPED_NEWLINE_RE.sub(" ", cleaned)
    cleaned = _DOUBLE_QUOTE_ESCAPE_RE.sub('"', cleaned)
    cleaned = _HTML_TAG_RE.sub(" ", cleaned)
    cleaned = _URL_RE.sub(" ", cleaned)
    cleaned = _CONTROL_CHAR_RE.sub(" ", cleaned)
    cleaned = cleaned.lower()
    cleaned = _NON_WORD_PUNCT_RE.sub(" ", cleaned)
    cleaned = _MULTISPACE_RE.sub(" ", cleaned).strip()
    return cleaned


def is_valid_review_text(cleaned_text: str, min_alpha_chars: int = 3) -> bool:
    """Validate that a cleaned review contains meaningful alphabetic content."""
    if not cleaned_text or not isinstance(cleaned_text, str):
        return False
    alpha_count = sum(1 for ch in cleaned_text if ch.isalpha())
    return alpha_count >= min_alpha_chars
