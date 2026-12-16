import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCompactNumber,
  formatCurrency,
  formatPercentage,
  formatShortDate,
} from '../utils/formatters.js';

const TIMEFRAMES = [
  { id: '1W', label: '1W', days: 7 },
  { id: '1M', label: '1M', days: 30 },
  { id: '3M', label: '3M', days: 90 },
  { id: 'ALL', label: 'ALL', days: null },
];

function PriceTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const pct = row.percentage_change === null ? null : Number(row.percentage_change);

  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 p-3 text-xs shadow-xl">
      <div className="font-semibold text-slate-100">{row.trading_date}</div>
      <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 tabular-nums">
        <span className="text-slate-400">Open</span>
        <span className="text-right text-slate-100">{formatCurrency(row.open_price, currency)}</span>
        <span className="text-slate-400">High</span>
        <span className="text-right text-slate-100">{formatCurrency(row.high_price, currency)}</span>
        <span className="text-slate-400">Low</span>
        <span className="text-right text-slate-100">{formatCurrency(row.low_price, currency)}</span>
        <span className="text-slate-400">Close</span>
        <span className="text-right font-semibold text-sky-300">
          {formatCurrency(row.close_price, currency)}
        </span>
        <span className="text-slate-400">Change</span>
        <span
          className={`text-right font-medium ${
            pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-rose-400' : 'text-slate-300'
          }`}
        >
          {formatPercentage(pct)}
        </span>
        <span className="text-slate-400">Volume</span>
        <span className="text-right text-slate-100">{formatCompactNumber(row.volume)}</span>
      </div>
    </div>
  );
}

export function PriceHistoryChart({
  ticker,
  prices,
  timeframe,
  onTimeframeChange,
  loading,
  error,
}) {
  const chartData = prices.map((bar) => ({
    ...bar,
    close_num: Number(bar.close_price),
    volume_num: Number(bar.volume),
  }));

  const firstClose = chartData.length > 0 ? chartData[0].close_num : null;
  const lastClose = chartData.length > 0 ? chartData[chartData.length - 1].close_num : null;
  const isPositivePeriod = firstClose !== null && lastClose !== null && lastClose >= firstClose;
  const strokeColor = isPositivePeriod ? '#4ade80' : '#fb7185';
  const currency = ticker?.currency || 'USD';

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-50">
              {ticker ? `${ticker.symbol} — ${ticker.company_name}` : 'Price History'}
            </h2>
            {ticker?.exchange && (
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
                {ticker.exchange}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Daily closing price &amp; trading volume ({chartData.length} sessions)
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => onTimeframeChange(tf)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                timeframe === tf.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 h-64 w-full sm:h-72">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Loading price history...
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center text-sm text-rose-400">
            {error}
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No historical prices found for this range.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="priceAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.10} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis
                dataKey="trading_date"
                tickFormatter={formatShortDate}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: '#475569' }}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                yAxisId="price"
                domain={['auto', 'auto']}
                tickFormatter={(val) => `$${Number(val).toFixed(0)}`}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <YAxis
                yAxisId="volume"
                orientation="right"
                hide
                domain={[0, (dataMax) => dataMax * 4]}
              />
              <Tooltip content={<PriceTooltip currency={currency} />} />
              <Bar
                yAxisId="volume"
                dataKey="volume_num"
                fill="#64748b"
                opacity={0.22}
                radius={[2, 2, 0, 0]}
              />
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="close_num"
                stroke={strokeColor}
                strokeWidth={2}
                fill="url(#priceAreaFill)"
                activeDot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
