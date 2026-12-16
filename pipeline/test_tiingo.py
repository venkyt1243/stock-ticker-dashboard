"""Validate the 20-ticker config and run a real Tiingo historical EOD price request."""

import json
import os
import sys
from datetime import date, timedelta
from pathlib import Path
import requests
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
TICKERS_PATH = Path(__file__).resolve().parent / "tickers.json"
TIINGO_BASE_URL = "https://api.tiingo.com/tiingo/daily"
REQUIRED_TICKER_FIELDS = (
    "symbol",
    "company_name",
    "sector",
    "industry",
    "exchange",
    "country",
    "currency",
)


def load_tickers() -> list[dict[str, str]]:
    """Load and validate the configured target ticker list."""
    with TICKERS_PATH.open("r", encoding="utf-8") as handle:
        tickers = json.load(handle)

    if len(tickers) != 20:
        raise ValueError(f"Expected 20 configured tickers, found {len(tickers)}")

    seen = set()
    for entry in tickers:
        missing = [field for field in REQUIRED_TICKER_FIELDS if not entry.get(field)]
        if missing:
            raise ValueError(f"Ticker entry missing fields {missing}: {entry}")
        key = (entry["symbol"], entry["exchange"])
        if key in seen:
            raise ValueError(f"Duplicate listing in tickers.json: {key}")
        seen.add(key)

    return tickers


def load_tiingo_token() -> str:
    """Load TIINGO_API_KEY from the project root .env file."""
    env_path = ROOT_DIR / ".env"
    if not env_path.exists():
        print(f"ERROR: Missing {env_path}.")
        sys.exit(1)

    load_dotenv(env_path)
    token = os.getenv("TIINGO_API_KEY", "").strip()
    if not token or token.startswith("your-"):
        print("ERROR: Missing or placeholder TIINGO_API_KEY in .env.")
        sys.exit(1)

    return token


def main() -> int:
    tickers = load_tickers()
    sectors = sorted({item["sector"] for item in tickers})
    print(f"[PASS] Loaded {len(tickers)} valid tickers across {len(sectors)} sectors: {', '.join(sectors)}")

    token = load_tiingo_token()
    sample_symbol = tickers[0]["symbol"]
    end_dt = date.today()
    start_dt = end_dt - timedelta(days=14)

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Token {token}",
    }

    meta_resp = requests.get(f"{TIINGO_BASE_URL}/{sample_symbol}", headers=headers, timeout=15)
    if meta_resp.status_code != 200:
        print(f"[FAIL] Tiingo metadata request for {sample_symbol} returned HTTP {meta_resp.status_code}: {meta_resp.text}")
        return 1
    meta = meta_resp.json()
    print(
        f"[PASS] Tiingo metadata for {sample_symbol}: "
        f"name={meta.get('name')!r}, exchangeCode={meta.get('exchangeCode')!r}, "
        f"startDate={meta.get('startDate')!r}, endDate={meta.get('endDate')!r}"
    )

    meta_end = meta.get("endDate")
    if meta_end:
        end_dt = min(end_dt, date.fromisoformat(meta_end[:10]))
        start_dt = end_dt - timedelta(days=14)

    prices_resp = requests.get(
        f"{TIINGO_BASE_URL}/{sample_symbol}/prices",
        headers=headers,
        params={"startDate": start_dt.isoformat(), "endDate": end_dt.isoformat()},
        timeout=15,
    )
    if prices_resp.status_code != 200:
        print(f"[FAIL] Tiingo prices request for {sample_symbol} returned HTTP {prices_resp.status_code}: {prices_resp.text}")
        return 1

    bars = prices_resp.json()
    if not isinstance(bars, list) or not bars:
        print(f"[FAIL] Tiingo returned empty or unexpected price payload for {sample_symbol}: {bars}")
        return 1

    latest = bars[-1]
    print(
        f"[PASS] Tiingo returned {len(bars)} daily bar(s) for {sample_symbol} "
        f"({bars[0]['date'][:10]} to {latest['date'][:10]})"
    )
    print(
        f"       Latest bar: date={latest['date'][:10]}, open={latest['open']}, "
        f"high={latest['high']}, low={latest['low']}, close={latest['close']}, volume={latest['volume']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
