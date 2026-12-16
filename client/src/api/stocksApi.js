const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

async function fetchApi(path, { signal } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload;
}

function toQueryString(params) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export function fetchMarketSummary(options) {
  return fetchApi('/stocks/summary', options);
}

export function fetchLatestStocks(params = {}, options) {
  return fetchApi(`/stocks/latest${toQueryString(params)}`, options);
}

export function fetchStockHistory(symbol, params = {}, options) {
  const encodedSymbol = encodeURIComponent(symbol);
  return fetchApi(`/stocks/${encodedSymbol}/history${toQueryString(params)}`, options);
}
