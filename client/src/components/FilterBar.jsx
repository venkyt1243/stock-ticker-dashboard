import { useRef } from 'react';
import { ChevronDown, RotateCcw, Search, X } from 'lucide-react';

const EXCHANGES = ['NASDAQ', 'NYSE'];

const fieldBase =
  'h-10 w-full rounded-lg border border-slate-600 bg-slate-900 text-sm text-slate-100 ' +
  'shadow-sm transition placeholder:text-slate-500 hover:border-slate-500 ' +
  'focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25';

function Field({ label, children, className = '' }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}

function SelectField({ label, value, onChange, children, className }) {
  return (
    <Field label={label} className={className}>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className={`${fieldBase} cursor-pointer appearance-none pl-3 pr-9`}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      </div>
    </Field>
  );
}

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-sky-700">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="rounded-full p-0.5 text-sky-600/70 transition hover:bg-sky-100 hover:text-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

export function FilterBar({
  search,
  onSearchChange,
  sector,
  onSectorChange,
  exchange,
  onExchangeChange,
  sectors,
  onReset,
}) {
  const inputRef = useRef(null);
  const hasActiveFilters = Boolean(search || sector || exchange);

  return (
    <section
      aria-label="Ticker filters"
      className="rounded-xl border border-slate-700 bg-slate-800/80 p-4 shadow-sm ring-1 ring-inset ring-slate-700/30 sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <Field label="Search" className="flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Symbol or company, e.g. AAPL, NVIDIA"
              aria-label="Search tickers"
              className={`${fieldBase} pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex lg:items-end">
          <SelectField
            label="Sector"
            value={sector}
            onChange={onSectorChange}
            className="lg:w-48"
          >
            <option value="">All Sectors</option>
            {sectors.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Exchange"
            value={exchange}
            onChange={onExchangeChange}
            className="lg:w-40"
          >
            <option value="">All Exchanges</option>
            {EXCHANGES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectField>

          <button
            type="button"
            onClick={onReset}
            disabled={!hasActiveFilters}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-slate-300 disabled:hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
          <span className="text-xs text-slate-500">Active filters:</span>
          {search && <Chip label={`“${search}”`} onRemove={() => onSearchChange('')} />}
          {sector && <Chip label={sector} onRemove={() => onSectorChange('')} />}
          {exchange && <Chip label={exchange} onRemove={() => onExchangeChange('')} />}
        </div>
      )}
    </section>
  );
}
