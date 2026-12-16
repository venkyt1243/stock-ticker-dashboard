import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatCompactNumber,
  formatCurrency,
  formatPercentage,
  formatSignedCurrency,
} from '../utils/formatters.js';

const COLUMNS = [
  { key: 'symbol', label: 'Symbol', align: 'left', mobile: true },
  { key: 'company_name', label: 'Company', align: 'left', mobile: false },
  { key: 'sector', label: 'Sector', align: 'left', mobile: false },
  { key: 'close_price', label: 'Close', align: 'right' },
  { key: 'price_change', label: 'Change', align: 'right' },
  { key: 'percentage_change', label: '% Change', align: 'right' },
  { key: 'volume', label: 'Volume', align: 'right', mobile: false },
  { key: 'trading_date', label: 'Date', align: 'right', mobile: false },
];

function SortIcon({ column, sortBy, sortOrder }) {
  if (column !== sortBy) {
    return <ArrowUpDown className="h-3.5 w-3.5 text-slate-600" />;
  }
  return sortOrder === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-sky-400" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-sky-400" />
  );
}

export function StockTable({
  stocks,
  selectedSymbol,
  onSelectSymbol,
  sortBy,
  sortOrder,
  onSortChange,
  pagination,
  onPageChange,
  limit,
  onLimitChange,
  loading,
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-800 text-sm">
          <thead className="bg-slate-950/70 text-xs font-medium uppercase tracking-wider text-slate-400">
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`${col.mobile === false ? 'hidden sm:table-cell' : ''} px-3 py-3 sm:px-4 ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  <button
                    type="button"
                    onClick={() => onSortChange(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-slate-100 ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    <SortIcon column={col.key} sortBy={sortBy} sortOrder={sortOrder} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/70">
            {loading && stocks.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-slate-400">
                  Loading stocks...
                </td>
              </tr>
            ) : stocks.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-slate-400">
                  No stocks match the current filters.
                </td>
              </tr>
            ) : (
              stocks.map((row) => {
                const isSelected = row.symbol === selectedSymbol;
                const change = row.price_change === null ? null : Number(row.price_change);
                const pct =
                  row.percentage_change === null ? null : Number(row.percentage_change);
                const moveClass =
                  pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-rose-400' : 'text-slate-300';

                return (
                  <tr
                    key={row.symbol}
                    onClick={() => onSelectSymbol(row.symbol)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-sky-500/15 shadow-[inset_3px_0_0_#38bdf8] hover:bg-sky-500/20'
                        : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-slate-100 sm:px-4">
                      <div className="flex items-center gap-2">
                        <span>{row.symbol}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                          {row.exchange}
                        </span>
                      </div>
                    </td>
                    <td className="hidden max-w-[220px] truncate px-4 py-3 text-slate-300 sm:table-cell">
                      {row.company_name}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-slate-400 sm:table-cell">
                      {row.sector}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-medium text-slate-100 tabular-nums sm:px-4">
                      {formatCurrency(row.close_price, row.currency)}
                    </td>
                    <td className={`whitespace-nowrap px-3 py-3 text-right tabular-nums sm:px-4 ${moveClass}`}>
                      {formatSignedCurrency(change, row.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums sm:px-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                          pct > 0
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : pct < 0
                              ? 'bg-rose-500/10 text-rose-400'
                              : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {formatPercentage(pct)}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-right text-slate-300 tabular-nums sm:table-cell">
                      {formatCompactNumber(row.volume)}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-right text-xs text-slate-400 tabular-nums sm:table-cell">
                      {row.trading_date}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-950/40 px-4 py-3 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span>
            Showing page <strong className="text-slate-200">{pagination.page}</strong> of{' '}
            <strong className="text-slate-200">{Math.max(pagination.totalPages, 1)}</strong> (
            {pagination.totalItems} tickers)
          </span>
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!pagination.hasPreviousPage}
            onClick={() => onPageChange(pagination.page - 1)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => onPageChange(pagination.page + 1)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
