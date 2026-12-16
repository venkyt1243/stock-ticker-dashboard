"""Validation and transformation helpers for daily OHLCV stock price records."""

from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any

PRICE_QUANTUM = Decimal("0.000001")
PCT_QUANTUM = Decimal("0.00000001")


def _parse_decimal(value: Any, field_name: str) -> Decimal:
    """Convert a numeric field to a finite Decimal rounded to 6 decimal places."""
    if value is None or isinstance(value, bool):
        raise ValueError(f"Missing or invalid {field_name}")
    try:
        dec = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError(f"Non-numeric {field_name}: {value!r}") from exc
    if not dec.is_finite():
        raise ValueError(f"Non-finite {field_name}: {value!r}")
    return dec.quantize(PRICE_QUANTUM, rounding=ROUND_HALF_UP)


def _parse_volume(value: Any) -> int:
    """Convert volume to a non-negative integer."""
    if value is None or isinstance(value, bool):
        raise ValueError("Missing or invalid volume")
    try:
        vol_dec = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError(f"Non-numeric volume: {value!r}") from exc
    if not vol_dec.is_finite() or vol_dec < 0 or vol_dec != vol_dec.to_integral_value():
        raise ValueError(f"Volume must be a non-negative integer, got {value!r}")
    return int(vol_dec)


def validate_and_normalize_bar(
    raw_bar: dict[str, Any],
    ticker_id: int,
) -> tuple[dict[str, Any] | None, str | None]:
    """Validate one raw Tiingo bar against database constraints and normalize it."""
    if not isinstance(raw_bar, dict):
        return None, "Bar payload is not an object"

    raw_date = raw_bar.get("date")
    if not isinstance(raw_date, str) or len(raw_date) < 10:
        return None, f"Invalid date: {raw_date!r}"
    date_part = raw_date[:10]
    try:
        date.fromisoformat(date_part)
    except ValueError:
        return None, f"Unparseable ISO date: {raw_date!r}"

    try:
        open_price = _parse_decimal(raw_bar.get("open"), "open")
        high_price = _parse_decimal(raw_bar.get("high"), "high")
        low_price = _parse_decimal(raw_bar.get("low"), "low")
        close_price = _parse_decimal(raw_bar.get("close"), "close")
        volume = _parse_volume(raw_bar.get("volume"))
    except ValueError as exc:
        return None, str(exc)

    if low_price <= 0:
        return None, f"low_price must be > 0, got {low_price}"
    if not (low_price <= open_price <= high_price):
        return None, f"open_price {open_price} outside [{low_price}, {high_price}]"
    if not (low_price <= close_price <= high_price):
        return None, f"close_price {close_price} outside [{low_price}, {high_price}]"

    record = {
        "ticker_id": ticker_id,
        "trading_date": date_part,
        "open_price": float(open_price),
        "high_price": float(high_price),
        "low_price": float(low_price),
        "close_price": float(close_price),
        "volume": volume,
        "previous_close": None,
    }
    return record, None


def attach_previous_close(
    records: list[dict[str, Any]],
    baseline_previous_close: float | Decimal | None = None,
) -> list[dict[str, Any]]:
    """Sort ticker bars chronologically and set previous_close from the prior bar."""
    ordered = sorted(records, key=lambda item: item["trading_date"])
    prev_close: float | None = None
    if baseline_previous_close is not None:
        prev_dec = _parse_decimal(baseline_previous_close, "baseline_previous_close")
        if prev_dec < 0:
            raise ValueError("baseline_previous_close must be >= 0")
        prev_close = float(prev_dec)

    enriched: list[dict[str, Any]] = []
    for row in ordered:
        updated = dict(row)
        updated["previous_close"] = prev_close
        enriched.append(updated)
        prev_close = updated["close_price"]

    return enriched


def compute_daily_change_preview(
    close_price: float | Decimal,
    previous_close: float | Decimal | None,
) -> tuple[float | None, float | None]:
    """Compute price_change and percentage_change matching schema.sql formulas."""
    if previous_close is None:
        return None, None
    close_dec = _parse_decimal(close_price, "close_price")
    prev_dec = _parse_decimal(previous_close, "previous_close")
    price_change = (close_dec - prev_dec).quantize(PRICE_QUANTUM, rounding=ROUND_HALF_UP)
    if prev_dec == 0:
        return float(price_change), None
    pct_change = (Decimal("100") * price_change / prev_dec).quantize(
        PCT_QUANTUM,
        rounding=ROUND_HALF_UP,
    )
    return float(price_change), float(pct_change)
