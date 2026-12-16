import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPercentage } from '../utils/formatters.js';

function SectorTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 p-2.5 text-xs shadow-xl">
      <div className="font-semibold text-slate-100">{item.sector}</div>
      <div className="mt-1 text-slate-300 tabular-nums">
        Avg Move: {formatPercentage(item.averagePercentageChange)}
      </div>
      <div className="text-slate-400">{item.tickerCount} tickers</div>
    </div>
  );
}

export function SectorPerformanceChart({ sectors, activeSector, onSelectSector }) {
  const data = (sectors || []).map((item) => ({
    ...item,
    shortLabel:
      item.sector.length > 14 ? `${item.sector.slice(0, 12)}…` : item.sector,
    avg: item.averagePercentageChange ?? 0,
  }));

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Sector Performance (Latest Session)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Click a bar to filter the watchlist by sector
          </p>
        </div>
      </div>

      <div className="mt-4 h-56 w-full">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No sector metrics available
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(val) => `${Number(val).toFixed(1)}%`}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: '#475569' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={108}
                tick={{ fill: '#cbd5e1', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine x={0} stroke="#64748b" />
              <Tooltip content={<SectorTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
              <Bar
                dataKey="avg"
                radius={[0, 4, 4, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  if (!entry?.sector) return;
                  onSelectSector(activeSector === entry.sector ? '' : entry.sector);
                }}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.sector}
                    fill={entry.avg >= 0 ? '#059669' : '#e11d48'}
                    fillOpacity={
                      !activeSector || activeSector === entry.sector ? 0.9 : 0.3
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
