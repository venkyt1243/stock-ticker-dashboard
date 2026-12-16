import { Activity, BarChart3, Layers, TrendingDown, TrendingUp } from 'lucide-react';
import { formatCompactNumber, formatPercentage } from '../utils/formatters.js';

export function SummaryCards({ summary, loading }) {
  if (loading && !summary) {
    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-slate-800 bg-slate-900/70 p-5"
          />
        ))}
      </section>
    );
  }

  const totalTickers = summary?.totalTickers ?? 0;
  const advancers = summary?.advancers ?? 0;
  const decliners = summary?.decliners ?? 0;
  const avgPct = summary?.averagePercentageChange ?? null;
  const totalVolume = summary?.totalVolume ?? 0;
  const sectorCount = summary?.sectors?.length ?? 0;
  const advRatio = totalTickers > 0 ? Math.round((advancers / totalTickers) * 100) : 0;

  const avgPositive = avgPct !== null && avgPct > 0;
  const avgNegative = avgPct !== null && avgPct < 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Tracked Equities</span>
          <Layers className="h-4 w-4 text-sky-400" />
        </div>
        <div className="mt-3 text-2xl font-semibold text-slate-50 tabular-nums">
          {totalTickers}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Across {sectorCount} GICS sectors
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Market Breadth</span>
          <Activity className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2 text-2xl font-semibold tabular-nums">
          <span className="text-emerald-400">{advancers}</span>
          <span className="text-sm font-normal text-slate-500">/</span>
          <span className="text-rose-400">{decliners}</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rose-500/30">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${advRatio}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Average Daily Move</span>
          {avgNegative ? (
            <TrendingDown className="h-4 w-4 text-rose-400" />
          ) : (
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          )}
        </div>
        <div
          className={`mt-3 text-2xl font-semibold tabular-nums ${
            avgPositive
              ? 'text-emerald-400'
              : avgNegative
                ? 'text-rose-400'
                : 'text-slate-100'
          }`}
        >
          {formatPercentage(avgPct)}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Equal-weight watchlist mean
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Aggregate Volume</span>
          <BarChart3 className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="mt-3 text-2xl font-semibold text-slate-50 tabular-nums">
          {formatCompactNumber(totalVolume)}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Shares traded on latest session
        </p>
      </div>
    </section>
  );
}
