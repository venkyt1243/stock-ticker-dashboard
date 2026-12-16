"""Shared configuration and client loaders for the TickerView Python pipeline."""

import json
import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import Client, create_client

PIPELINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = PIPELINE_DIR.parent
TICKERS_PATH = PIPELINE_DIR / "tickers.json"

REQUIRED_TICKER_FIELDS = (
    "symbol",
    "company_name",
    "sector",
    "industry",
    "exchange",
    "country",
    "currency",
)


def load_env() -> None:
    """Load environment variables from the root .env file if present."""
    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        load_dotenv(env_path)


def require_env(name: str) -> str:
    """Return a non-placeholder required environment variable."""
    value = os.getenv(name, "").strip()
    if not value or value.startswith("your-"):
        raise RuntimeError(f"Missing or placeholder environment variable: {name}")
    return value


def get_supabase_service_client() -> Client:
    """Create a Supabase client authenticated with the service_role key."""
    load_env()
    url = require_env("SUPABASE_URL").rstrip("/")
    if url.endswith("/rest/v1"):
        raise RuntimeError(
            "SUPABASE_URL must be the base Project URL without '/rest/v1'."
        )
    service_key = require_env("SUPABASE_SERVICE_ROLE_KEY")
    return create_client(url, service_key)


def get_tiingo_api_key() -> str:
    """Return the configured Tiingo API key."""
    load_env()
    return require_env("TIINGO_API_KEY")


def load_tickers(symbols: list[str] | None = None) -> list[dict[str, str]]:
    """Load and validate configured tickers, optionally filtered by symbol."""
    with TICKERS_PATH.open("r", encoding="utf-8") as handle:
        tickers = json.load(handle)

    if not isinstance(tickers, list) or not tickers:
        raise ValueError("tickers.json must contain a non-empty list of tickers.")

    normalized: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for entry in tickers:
        missing = [field for field in REQUIRED_TICKER_FIELDS if not entry.get(field)]
        if missing:
            raise ValueError(f"Ticker entry missing fields {missing}: {entry}")

        clean = {
            "symbol": entry["symbol"].strip().upper(),
            "company_name": entry["company_name"].strip(),
            "sector": entry["sector"].strip(),
            "industry": entry["industry"].strip(),
            "exchange": entry["exchange"].strip().upper(),
            "country": entry["country"].strip().upper(),
            "currency": entry["currency"].strip().upper(),
        }
        key = (clean["symbol"], clean["exchange"])
        if key in seen:
            raise ValueError(f"Duplicate listing in tickers.json: {key}")
        seen.add(key)
        normalized.append(clean)

    if not symbols:
        return normalized

    wanted = {sym.strip().upper() for sym in symbols if sym.strip()}
    filtered = [item for item in normalized if item["symbol"] in wanted]
    found = {item["symbol"] for item in filtered}
    unknown = sorted(wanted - found)
    if unknown:
        raise ValueError(f"Unknown symbol(s) not in tickers.json: {', '.join(unknown)}")
    return filtered
