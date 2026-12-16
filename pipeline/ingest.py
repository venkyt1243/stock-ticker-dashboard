"""Daily stock price ETL pipeline: extract from Tiingo, validate, and load into Supabase."""

import argparse
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from supabase import Client

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pipeline.config import get_supabase_service_client, get_tiingo_api_key, load_tickers
from pipeline.tiingo_client import TiingoAPIError, TiingoClient
from pipeline.transform import attach_previous_close, validate_and_normalize_bar

UPSERT_BATCH_SIZE = 500


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI flags for manual or scheduled ingestion runs."""
    parser = argparse.ArgumentParser(description="Ingest Tiingo daily EOD prices into Supabase.")
    parser.add_argument(
        "--days",
        type=int,
        default=90,
        help="Number of calendar days of history to fetch when --start-date is omitted (default: 90).",
    )
    parser.add_argument(
        "--start-date",
        type=str,
        default=None,
        help="Inclusive start date (YYYY-MM-DD). Overrides --days.",
    )
    parser.add_argument(
        "--end-date",
        type=str,
        default=None,
        help="Inclusive end date (YYYY-MM-DD). Defaults to today UTC.",
    )
    parser.add_argument(
        "--symbols",
        type=str,
        default=None,
        help="Optional comma-separated list of ticker symbols to ingest.",
    )
    return parser.parse_args(argv)


def resolve_date_window(args: argparse.Namespace) -> tuple[str, str]:
    """Validate and resolve the inclusive (start_date, end_date) ISO date window."""
    if args.days <= 0:
        raise ValueError("--days must be a positive integer.")

    end_dt = date.fromisoformat(args.end_date) if args.end_date else datetime.now(timezone.utc).date()
    if args.start_date:
        start_dt = date.fromisoformat(args.start_date)
    else:
        start_dt = end_dt - timedelta(days=args.days)

    if start_dt > end_dt:
        raise ValueError(f"start_date ({start_dt}) cannot be after end_date ({end_dt}).")

    return start_dt.isoformat(), end_dt.isoformat()


def start_ingestion_run(supabase: Client) -> tuple[int, datetime]:
    """Insert an initial 'running' row into ingestion_logs and return (run_id, start_time)."""
    started_at = datetime.now(timezone.utc)
    response = (
        supabase.table("ingestion_logs")
        .insert({"start_time": started_at.isoformat(), "status": "running"})
        .execute()
    )
    if not response.data:
        raise RuntimeError("Failed to create ingestion_logs entry.")
    return int(response.data[0]["run_id"]), started_at


def finish_ingestion_run(
    supabase: Client,
    run_id: int,
    started_at: datetime,
    status: str,
    records_fetched: int,
    records_loaded: int,
    records_failed: int,
    error_message: str | None = None,
) -> None:
    """Update ingestion_logs with final run status, timing, and record counts."""
    ended_at = max(datetime.now(timezone.utc), started_at)
    payload = {
        "end_time": ended_at.isoformat(),
        "status": status,
        "records_fetched": records_fetched,
        "records_loaded": records_loaded,
        "records_failed": records_failed,
        "error_message": error_message[:2000] if error_message else None,
    }
    supabase.table("ingestion_logs").update(payload).eq("run_id", run_id).execute()


def sync_tickers(supabase: Client, tickers: list[dict[str, str]]) -> dict[tuple[str, str], int]:
    """Upsert configured ticker metadata into dim_ticker and return (symbol, exchange) -> ticker_id."""
    response = (
        supabase.table("dim_ticker")
        .upsert(tickers, on_conflict="symbol,exchange")
        .execute()
    )
    rows = response.data or []
    mapping = {(row["symbol"], row["exchange"]): int(row["ticker_id"]) for row in rows}

    if len(mapping) != len(tickers):
        lookup = supabase.table("dim_ticker").select("ticker_id,symbol,exchange").execute()
        mapping = {
            (row["symbol"], row["exchange"]): int(row["ticker_id"])
            for row in (lookup.data or [])
        }
    return mapping


def get_baseline_previous_close(
    supabase: Client,
    ticker_id: int,
    first_trading_date: str,
) -> float | None:
    """Fetch the close_price immediately prior to first_trading_date from fact_stock_prices."""
    response = (
        supabase.table("fact_stock_prices")
        .select("close_price")
        .eq("ticker_id", ticker_id)
        .lt("trading_date", first_trading_date)
        .order("trading_date", desc=True)
        .limit(1)
        .execute()
    )
    rows = response.data or []
    if not rows:
        return None
    return float(rows[0]["close_price"])


def upsert_price_batches(supabase: Client, records: list[dict[str, Any]]) -> int:
    """Upsert normalized daily price records in batches on (ticker_id, trading_date)."""
    loaded = 0
    for idx in range(0, len(records), UPSERT_BATCH_SIZE):
        batch = records[idx : idx + UPSERT_BATCH_SIZE]
        supabase.table("fact_stock_prices").upsert(
            batch,
            on_conflict="ticker_id,trading_date",
        ).execute()
        loaded += len(batch)
    return loaded


def process_ticker(
    supabase: Client,
    tiingo: TiingoClient,
    ticker: dict[str, str],
    ticker_id: int,
    start_date: str,
    end_date: str,
) -> tuple[int, int, int, list[str]]:
    """Extract, validate, enrich, and load bars for one ticker."""
    symbol = ticker["symbol"]
    raw_bars = tiingo.fetch_daily_prices(symbol, start_date=start_date, end_date=end_date)
    fetched = len(raw_bars)
    if fetched == 0:
        return 0, 0, 0, [f"{symbol}: no bars returned for {start_date}..{end_date}"]

    valid_records: list[dict[str, Any]] = []
    failed = 0
    errors: list[str] = []
    for bar in raw_bars:
        normalized, reason = validate_and_normalize_bar(bar, ticker_id)
        if normalized is None:
            failed += 1
            errors.append(f"{symbol}: invalid bar ({reason})")
        else:
            valid_records.append(normalized)

    if not valid_records:
        return fetched, 0, failed, errors

    valid_records.sort(key=lambda item: item["trading_date"])
    baseline_prev = get_baseline_previous_close(
        supabase,
        ticker_id=ticker_id,
        first_trading_date=valid_records[0]["trading_date"],
    )
    enriched = attach_previous_close(valid_records, baseline_previous_close=baseline_prev)
    loaded = upsert_price_batches(supabase, enriched)
    return fetched, loaded, failed, errors


def run_pipeline(args: argparse.Namespace) -> int:
    """Execute the full ingestion workflow and log run results."""
    symbols = args.symbols.split(",") if args.symbols else None
    tickers = load_tickers(symbols=symbols)
    start_date, end_date = resolve_date_window(args)

    supabase = get_supabase_service_client()
    tiingo = TiingoClient(api_key=get_tiingo_api_key())
    run_id, started_at = start_ingestion_run(supabase)

    records_fetched = 0
    records_loaded = 0
    records_failed = 0
    errors: list[str] = []

    try:
        ticker_map = sync_tickers(supabase, tickers)

        for ticker in tickers:
            key = (ticker["symbol"], ticker["exchange"])
            ticker_id = ticker_map.get(key)
            if ticker_id is None:
                records_failed += 1
                errors.append(f"{ticker['symbol']}: missing ticker_id after sync")
                continue

            try:
                fetched, loaded, failed, ticker_errors = process_ticker(
                    supabase=supabase,
                    tiingo=tiingo,
                    ticker=ticker,
                    ticker_id=ticker_id,
                    start_date=start_date,
                    end_date=end_date,
                )
                records_fetched += fetched
                records_loaded += loaded
                records_failed += failed
                errors.extend(ticker_errors)
                print(
                    f"[INFO] {ticker['symbol']}: fetched={fetched}, loaded={loaded}, failed={failed}"
                )
            except (TiingoAPIError, Exception) as exc:
                records_failed += 1
                msg = f"{ticker['symbol']}: {exc}"
                errors.append(msg)
                print(f"[WARN] {msg}")

        if records_loaded == 0 and errors:
            status = "failed"
        elif errors or records_failed > 0:
            status = "partial"
        else:
            status = "success"

        error_summary = "; ".join(errors) if errors else None
        finish_ingestion_run(
            supabase=supabase,
            run_id=run_id,
            started_at=started_at,
            status=status,
            records_fetched=records_fetched,
            records_loaded=records_loaded,
            records_failed=records_failed,
            error_message=error_summary,
        )
        print(
            f"[DONE] run_id={run_id} status={status} "
            f"fetched={records_fetched} loaded={records_loaded} failed={records_failed}"
        )
        return 0 if status in {"success", "partial"} else 1

    except Exception as exc:
        finish_ingestion_run(
            supabase=supabase,
            run_id=run_id,
            started_at=started_at,
            status="failed",
            records_fetched=records_fetched,
            records_loaded=records_loaded,
            records_failed=records_failed,
            error_message=str(exc),
        )
        print(f"[FAIL] run_id={run_id} fatal error: {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(run_pipeline(parse_args()))
