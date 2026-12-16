"""Tiingo REST API client with retry and backoff for daily EOD stock prices."""

import time
from typing import Any, Callable
import requests

TIINGO_DAILY_URL = "https://api.tiingo.com/tiingo/daily"
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


class TiingoAPIError(RuntimeError):
    """Raised when a Tiingo API request fails after retries or returns a non-retryable error."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class TiingoClient:
    """HTTP client for fetching Tiingo daily historical OHLCV bars."""

    def __init__(
        self,
        api_key: str,
        timeout_seconds: float = 15.0,
        max_retries: int = 3,
        backoff_seconds: float = 1.0,
        sleep_fn: Callable[[float], None] = time.sleep,
        session: requests.Session | None = None,
    ) -> None:
        if not api_key:
            raise ValueError("Tiingo API key must not be empty.")
        self._timeout = timeout_seconds
        self._max_retries = max_retries
        self._backoff = backoff_seconds
        self._sleep = sleep_fn
        self._session = session or requests.Session()
        self._headers = {
            "Content-Type": "application/json",
            "Authorization": f"Token {api_key}",
        }

    def fetch_daily_prices(
        self,
        symbol: str,
        start_date: str,
        end_date: str | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch daily EOD price bars for a single ticker with exponential backoff."""
        clean_symbol = symbol.strip().upper()
        url = f"{TIINGO_DAILY_URL}/{clean_symbol}/prices"
        params: dict[str, str] = {"startDate": start_date}
        if end_date:
            params["endDate"] = end_date

        last_error: Exception | None = None
        for attempt in range(self._max_retries + 1):
            try:
                response = self._session.get(
                    url,
                    headers=self._headers,
                    params=params,
                    timeout=self._timeout,
                )
            except requests.RequestException as exc:
                last_error = exc
                if attempt < self._max_retries:
                    self._sleep(self._backoff * (2 ** attempt))
                    continue
                raise TiingoAPIError(
                    f"Network error fetching {clean_symbol} after {self._max_retries + 1} attempts: {exc}"
                ) from exc

            if response.status_code == 200:
                payload = response.json()
                if not isinstance(payload, list):
                    raise TiingoAPIError(
                        f"Unexpected non-list payload for {clean_symbol}",
                        status_code=response.status_code,
                    )
                return payload

            if response.status_code in RETRYABLE_STATUS_CODES and attempt < self._max_retries:
                self._sleep(self._backoff * (2 ** attempt))
                continue

            raise TiingoAPIError(
                f"Tiingo API returned HTTP {response.status_code} for {clean_symbol}: {response.text[:300]}",
                status_code=response.status_code,
            )

        raise TiingoAPIError(
            f"Failed fetching {clean_symbol}: {last_error}"
        )
