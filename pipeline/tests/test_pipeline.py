"""Unit tests for transformation, validation, daily change math, and Tiingo retries."""

import unittest
from unittest.mock import MagicMock
import requests

from pipeline.tiingo_client import TiingoAPIError, TiingoClient
from pipeline.transform import (
    attach_previous_close,
    compute_daily_change_preview,
    validate_and_normalize_bar,
)


class TransformTests(unittest.TestCase):
    """Tests for OHLCV validation, normalization, and previous_close logic."""

    def test_valid_bar_normalizes_and_rounds(self) -> None:
        raw = {
            "date": "2026-12-15T00:00:00.000Z",
            "open": 332.2100004,
            "high": 333.38,
            "low": 327.63,
            "close": 327.68,
            "volume": 39990611,
        }
        record, err = validate_and_normalize_bar(raw, ticker_id=1)
        self.assertIsNone(err)
        self.assertIsNotNone(record)
        self.assertEqual(record["trading_date"], "2026-12-15")
        self.assertEqual(record["open_price"], 332.21)
        self.assertEqual(record["volume"], 39990611)

    def test_rejects_invalid_price_bounds(self) -> None:
        bad_low = {
            "date": "2026-12-15T00:00:00Z",
            "open": 10.0,
            "high": 12.0,
            "low": 0.0,
            "close": 11.0,
            "volume": 100,
        }
        record, err = validate_and_normalize_bar(bad_low, ticker_id=1)
        self.assertIsNone(record)
        self.assertIn("low_price must be > 0", err)

        bad_close = {
            "date": "2026-12-15T00:00:00Z",
            "open": 10.0,
            "high": 12.0,
            "low": 9.0,
            "close": 12.5,
            "volume": 100,
        }
        record, err = validate_and_normalize_bar(bad_close, ticker_id=1)
        self.assertIsNone(record)
        self.assertIn("close_price", err)

    def test_rejects_negative_or_fractional_volume(self) -> None:
        for bad_vol in (-5, 10.5, "abc"):
            raw = {
                "date": "2026-12-15T00:00:00Z",
                "open": 10.0,
                "high": 12.0,
                "low": 9.0,
                "close": 11.0,
                "volume": bad_vol,
            }
            record, err = validate_and_normalize_bar(raw, ticker_id=1)
            self.assertIsNone(record)
            self.assertIsNotNone(err)

    def test_attach_previous_close_sorts_and_chains(self) -> None:
        bars = [
            {"ticker_id": 1, "trading_date": "2026-12-15", "close_price": 110.0},
            {"ticker_id": 1, "trading_date": "2026-12-14", "close_price": 100.0},
        ]
        enriched = attach_previous_close(bars, baseline_previous_close=95.0)
        self.assertEqual([r["trading_date"] for r in enriched], ["2026-12-14", "2026-12-15"])
        self.assertEqual(enriched[0]["previous_close"], 95.0)
        self.assertEqual(enriched[1]["previous_close"], 100.0)

    def test_compute_daily_change_preview(self) -> None:
        self.assertEqual(compute_daily_change_preview(110.0, None), (None, None))
        change, pct = compute_daily_change_preview(110.0, 100.0)
        self.assertEqual(change, 10.0)
        self.assertEqual(pct, 10.0)


class TiingoClientRetryTests(unittest.TestCase):
    """Tests for TiingoClient retry and exponential backoff behavior."""

    def test_retries_on_429_and_503_then_succeeds(self) -> None:
        resp_429 = MagicMock(status_code=429, text="rate limited")
        resp_503 = MagicMock(status_code=503, text="upstream busy")
        resp_200 = MagicMock(status_code=200)
        resp_200.json.return_value = [{"date": "2026-12-15T00:00:00Z", "close": 100.0}]

        session = MagicMock()
        session.get.side_effect = [resp_429, resp_503, resp_200]
        sleeps: list[float] = []

        client = TiingoClient(
            api_key="test-token",
            max_retries=3,
            backoff_seconds=1.0,
            sleep_fn=sleeps.append,
            session=session,
        )
        bars = client.fetch_daily_prices("AAPL", start_date="2026-12-01")
        self.assertEqual(len(bars), 1)
        self.assertEqual(session.get.call_count, 3)
        self.assertEqual(sleeps, [1.0, 2.0])

    def test_retries_on_network_exception_then_fails(self) -> None:
        session = MagicMock()
        session.get.side_effect = requests.ConnectionError("dns failure")
        sleeps: list[float] = []

        client = TiingoClient(
            api_key="test-token",
            max_retries=2,
            backoff_seconds=0.5,
            sleep_fn=sleeps.append,
            session=session,
        )
        with self.assertRaises(TiingoAPIError):
            client.fetch_daily_prices("AAPL", start_date="2026-12-01")

        self.assertEqual(session.get.call_count, 3)
        self.assertEqual(sleeps, [0.5, 1.0])

    def test_does_not_retry_on_404(self) -> None:
        resp_404 = MagicMock(status_code=404, text="not found")
        session = MagicMock()
        session.get.return_value = resp_404
        sleeps: list[float] = []

        client = TiingoClient(
            api_key="test-token",
            max_retries=3,
            backoff_seconds=1.0,
            sleep_fn=sleeps.append,
            session=session,
        )
        with self.assertRaises(TiingoAPIError) as ctx:
            client.fetch_daily_prices("BADSYM", start_date="2026-12-01")

        self.assertEqual(ctx.exception.status_code, 404)
        self.assertEqual(session.get.call_count, 1)
        self.assertEqual(sleeps, [])


if __name__ == "__main__":
    unittest.main()
