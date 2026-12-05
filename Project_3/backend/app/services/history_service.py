"""SQLite prediction history storage for VANTA SENSE.

Designed as a non-blocking auxiliary service: core ML prediction endpoints continue
operating normally even if persistence encounters an I/O issue.
"""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from app.config import HISTORY_DB_PATH


class HistoryService:
    """Lightweight SQLite store for user-submitted prediction history."""

    def __init__(self, db_path: Path = HISTORY_DB_PATH) -> None:
        self.db_path = db_path

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=5.0)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
        finally:
            conn.close()

    def initialize(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS prediction_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    review_text TEXT NOT NULL,
                    sentiment TEXT NOT NULL,
                    predicted_class INTEGER NOT NULL,
                    positive_probability REAL NOT NULL,
                    negative_probability REAL NOT NULL,
                    source TEXT NOT NULL DEFAULT 'single',
                    processing_time_ms REAL NOT NULL DEFAULT 0.0,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def is_healthy(self) -> bool:
        try:
            with self._connect() as conn:
                conn.execute("SELECT 1")
            return True
        except Exception:
            return False

    def record_prediction(
        self,
        review_text: str,
        sentiment: str,
        predicted_class: int,
        positive_probability: float,
        negative_probability: float,
        source: str = "single",
        processing_time_ms: float = 0.0,
    ) -> None:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO prediction_history (
                    review_text, sentiment, predicted_class,
                    positive_probability, negative_probability,
                    source, processing_time_ms, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    review_text,
                    sentiment,
                    predicted_class,
                    positive_probability,
                    negative_probability,
                    source,
                    processing_time_ms,
                    now_iso,
                ),
            )
            conn.commit()

    def record_batch(self, items: list[dict[str, Any]], source: str = "batch") -> None:
        if not items:
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        rows = [
            (
                item["review_text"],
                item["sentiment"],
                int(item["predicted_class"]),
                float(item["positive_probability"]),
                float(item["negative_probability"]),
                source,
                float(item.get("processing_time_ms", 0.0)),
                now_iso,
            )
            for item in items
        ]
        with self._connect() as conn:
            conn.executemany(
                """
                INSERT INTO prediction_history (
                    review_text, sentiment, predicted_class,
                    positive_probability, negative_probability,
                    source, processing_time_ms, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows,
            )
            conn.commit()

    def get_history(
        self,
        sentiment: str = "ALL",
        search: str = "",
        limit: int = 200,
    ) -> dict[str, Any]:
        safe_limit = max(1, min(int(limit), 500))
        clauses: list[str] = []
        params: list[Any] = []

        norm_sentiment = sentiment.upper().strip()
        if norm_sentiment in ("POSITIVE", "NEGATIVE"):
            clauses.append("sentiment = ?")
            params.append(norm_sentiment)

        norm_search = search.strip()
        if norm_search:
            clauses.append("LOWER(review_text) LIKE ?")
            params.append(f"%{norm_search.lower()}%")

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        with self._connect() as conn:
            items_rows = conn.execute(
                f"""
                SELECT id, review_text, sentiment, predicted_class,
                       positive_probability, negative_probability,
                       source, processing_time_ms, created_at
                FROM prediction_history
                {where_sql}
                ORDER BY id DESC
                LIMIT ?
                """,
                [*params, safe_limit],
            ).fetchall()

            matching_count_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM prediction_history {where_sql}",
                params,
            ).fetchone()

            # Overall application-user prediction statistics (distinct from training dataset stats).
            stats_row = conn.execute(
                """
                SELECT
                    COUNT(*) AS total_analyzed,
                    COALESCE(SUM(CASE WHEN sentiment = 'POSITIVE' THEN 1 ELSE 0 END), 0) AS positive_count,
                    COALESCE(SUM(CASE WHEN sentiment = 'NEGATIVE' THEN 1 ELSE 0 END), 0) AS negative_count,
                    COALESCE(AVG(positive_probability), 0.0) AS avg_positive_probability
                FROM prediction_history
                """
            ).fetchone()

            trend_rows = conn.execute(
                """
                SELECT
                    substr(created_at, 1, 10) AS date,
                    SUM(CASE WHEN sentiment = 'POSITIVE' THEN 1 ELSE 0 END) AS positive,
                    SUM(CASE WHEN sentiment = 'NEGATIVE' THEN 1 ELSE 0 END) AS negative,
                    COUNT(*) AS total
                FROM prediction_history
                GROUP BY substr(created_at, 1, 10)
                ORDER BY date ASC
                LIMIT 30
                """
            ).fetchall()

            source_rows = conn.execute(
                """
                SELECT source, COUNT(*) AS count
                FROM prediction_history
                GROUP BY source
                """
            ).fetchall()

        total_analyzed = int(stats_row["total_analyzed"])
        pos_count = int(stats_row["positive_count"])
        neg_count = int(stats_row["negative_count"])

        return {
            "items": [dict(row) for row in items_rows],
            "total_matching": int(matching_count_row["cnt"]),
            "stats": {
                "total_analyzed": total_analyzed,
                "positive_count": pos_count,
                "negative_count": neg_count,
                "positive_percentage": round(100.0 * pos_count / total_analyzed, 2) if total_analyzed else 0.0,
                "negative_percentage": round(100.0 * neg_count / total_analyzed, 2) if total_analyzed else 0.0,
                "avg_positive_probability": round(float(stats_row["avg_positive_probability"]), 4) if total_analyzed else 0.0,
                "daily_trend": [dict(r) for r in trend_rows],
                "source_breakdown": {r["source"]: int(r["count"]) for r in source_rows},
            },
        }

    def clear_history(self) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM prediction_history")
            deleted = cur.rowcount if cur.rowcount is not None else 0
            conn.commit()
        return int(deleted)


history_service = HistoryService()
