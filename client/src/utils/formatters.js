function isMissing(value) {
  return value === null || value === undefined || Number.isNaN(Number(value));
}

export function formatCurrency(value, currency = 'USD') {
  if (isMissing(value)) return '—';
  const num = Number(value);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return num < 0 ? `(${formatted})` : formatted;
}

export function formatSignedCurrency(value, currency = 'USD') {
  if (isMissing(value)) return '—';
  const num = Number(value);
  const formatted = formatCurrency(Math.abs(num), currency);
  if (num > 0) return `+${formatted}`;
  if (num < 0) return `(${formatted})`;
  return formatted;
}

export function formatPercentage(value) {
  if (isMissing(value)) return '—';
  const num = Number(value);
  if (num < 0) return `(${Math.abs(num).toFixed(2)}%)`;
  return `${num > 0 ? '+' : ''}${num.toFixed(2)}%`;
}

export function formatCompactNumber(value) {
  if (isMissing(value)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(value));
}

export function formatInteger(value) {
  if (isMissing(value)) return '—';
  return new Intl.NumberFormat('en-US').format(Number(value));
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function subtractDaysIso(isoDate, days) {
  if (!isoDate) return null;
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCDate(parsed.getUTCDate() - days);
  return parsed.toISOString().slice(0, 10);
}
