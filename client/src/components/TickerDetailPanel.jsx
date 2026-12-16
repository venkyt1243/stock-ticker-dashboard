import {
  formatCompactNumber,
  formatCurrency,
  formatInteger,
  formatPercentage,
  formatSignedCurrency,
} from '../utils/formatters.js';

export function TickerDetailPanel({ selectedStock, historyPrices }) {
  if (!selectedStock) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 text-sm text-slate-400">
        Select a ticker from the table to inspect session details.
      </div>
    );
  }

  const change = selectedStock.price_change === null ? null : Number(selectedStock.price_change);
  const pct =
    selectedStock.percentage_change === null ? null : Number(selectedStock.percentage_change);
  const currency = selectedStock.currency || 'USD';

  const periodHigh =
    historyPrices.length > 0
      ? Math.max(...historyPrices.map((p) => Number(p.high_price)))
      : null;
  const periodLow =
    historyPrices.length > 0
      ? Math.min(...historyPrices.map((p) => Number(p.low_price)))
      : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-50">{selectedStock.symbol}</h3>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
              {selectedStock.exchange}
            </span>
          </div>
          <p className="text-xs text-slate-400">{selectedStock.company_name}</p>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-xl font-semibold text-slate-50">
            {formatCurrency(selectedStock.close_price, currency)}
          </div>
          <div
            className={`text-xs font-medium ${
              change > 0 ? 'text-emerald-400' : change < 0 ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {formatSignedCurrency(change, currency)} ({formatPercentage(pct)})
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 text-slate-300">
          {selectedStock.sector || 'N/A'}
        </span>
        {selectedStock.industry && (
          <span className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 text-slate-400">
            {selectedStock.industry}
          </span>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs tabular-nums">
        <div>
          <dt className="text-slate-400">Open</dt>
          <dd className="mt-0.5 font-medium text-slate-100">
            {formatCurrency(selectedStock.open_price, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Prev Close</dt>
          <dd className="mt-0.5 font-medium text-slate-100">
            {formatCurrency(selectedStock.previous_close, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Day Range</dt>
          <dd className="mt-0.5 font-medium text-slate-100">
            {formatCurrency(selectedStock.low_price, currency)} –{' '}
            {formatCurrency(selectedStock.high_price, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Volume</dt>
          <dd className="mt-0.5 font-medium text-slate-100" title={formatInteger(selectedStock.volume)}>
            {formatCompactNumber(selectedStock.volume)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Window High</dt>
          <dd className="mt-0.5 font-medium text-slate-100">
            {formatCurrency(periodHigh, currency)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Window Low</dt>
          <dd className="mt-0.5 font-medium text-slate-100">
            {formatCurrency(periodLow, currency)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
