"""Verify Supabase database connectivity, schema relations, and RLS policies."""

import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from postgrest.exceptions import APIError
from supabase import Client, create_client

ROOT_DIR = Path(__file__).resolve().parent.parent
REQUIRED_ENV_VARS = (
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
)

SERVICE_READ_TARGETS = (
    ("dim_ticker", "ticker_id"),
    ("fact_stock_prices", "price_id"),
    ("v_daily_stock_prices", "price_id"),
    ("v_latest_stock_prices", "price_id"),
    ("ingestion_logs", "run_id"),
)

ANON_READ_TARGETS = (
    ("dim_ticker", "ticker_id"),
    ("fact_stock_prices", "price_id"),
    ("v_daily_stock_prices", "price_id"),
    ("v_latest_stock_prices", "price_id"),
)


def load_config() -> dict[str, str]:
    """Load required Supabase variables from the project root .env file."""
    env_path = ROOT_DIR / ".env"
    if not env_path.exists():
        print(f"ERROR: Missing {env_path}. Copy .env.example to .env and add your keys.")
        sys.exit(1)

    load_dotenv(env_path)
    config: dict[str, str] = {}
    missing = []
    for var in REQUIRED_ENV_VARS:
        value = os.getenv(var, "").strip()
        if not value or value.startswith("your-"):
            missing.append(var)
        else:
            config[var] = value

    if missing:
        print(f"ERROR: Missing or placeholder values in .env for: {', '.join(missing)}")
        sys.exit(1)

    parsed_url = config["SUPABASE_URL"].rstrip("/")
    if parsed_url.endswith("/rest/v1"):
        print(
            "ERROR: SUPABASE_URL should be the base Project URL "
            "(https://<project-ref>.supabase.co) without '/rest/v1'."
        )
        sys.exit(1)

    config["SUPABASE_URL"] = parsed_url
    return config


def verify_select(client: Client, role_label: str, targets: tuple[tuple[str, str], ...]) -> bool:
    """Verify read access to each table or view without mutating data."""
    all_ok = True
    for relation, column in targets:
        try:
            response = client.table(relation).select(column).limit(1).execute()
            count = len(response.data or [])
            print(f"[PASS] {role_label} SELECT {relation} (sample rows returned: {count})")
        except Exception as exc:
            all_ok = False
            print(f"[FAIL] {role_label} SELECT {relation}: {exc}")
    return all_ok


def verify_anon_write_blocked(anon_client: Client) -> bool:
    """Confirm anon role cannot insert into RLS-protected tables."""
    try:
        anon_client.table("ingestion_logs").insert({"status": "running"}).execute()
        print("[FAIL] anon INSERT into ingestion_logs unexpectedly succeeded")
        return False
    except APIError as exc:
        if exc.code == "42501":
            print(f"[PASS] anon INSERT into ingestion_logs blocked by RLS (code={exc.code})")
            return True
        print(f"[FAIL] Unexpected APIError testing anon RLS block (code={exc.code}): {exc.message}")
        return False
    except Exception as exc:
        print(f"[FAIL] Unexpected error testing anon RLS block: {exc}")
        return False


def main() -> int:
    config = load_config()
    url = config["SUPABASE_URL"]

    service_client = create_client(url, config["SUPABASE_SERVICE_ROLE_KEY"])
    anon_client = create_client(url, config["SUPABASE_ANON_KEY"])

    print("Verifying Supabase schema access and RLS policies...")
    service_ok = verify_select(service_client, "service_role", SERVICE_READ_TARGETS)
    anon_read_ok = verify_select(anon_client, "anon", ANON_READ_TARGETS)
    anon_block_ok = verify_anon_write_blocked(anon_client)

    if service_ok and anon_read_ok and anon_block_ok:
        print("All Supabase database access checks passed.")
        return 0

    print("One or more Supabase database checks failed.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
