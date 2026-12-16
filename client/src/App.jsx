import { Download, RefreshCw, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchLatestStocks,
  fetchMarketSummary,
  fetchStockHistory,
} from './api/stocksApi.js';
import { FilterBar } from './components/FilterBar.jsx';
import { PriceHistoryChart } from './components/PriceHistoryChart.jsx';
import { SectorPerformanceChart } from './components/SectorPerformanceChart.jsx';
import { StockTable } from './components/StockTable.jsx';
import { SummaryCards } from './components/SummaryCards.jsx';
import { TickerDetailPanel } from './components/TickerDetailPanel.jsx';
import { downloadStocksCsv } from './utils/csvExport.js';
import { subtractDaysIso } from './utils/formatters.js';

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function App() {
  const [summary, setSummary] = useState(null);
  const [stocks, setStocks] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sector, setSector] = useState('');
  const [exchange, setExchange] = useState('');
  const [sortBy, setSortBy] = useState('symbol');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const [selectedTickerMeta, setSelectedTickerMeta] = useState(null);
  const [historyPrices, setHistoryPrices] = useState([]);
  const [timeframe, setTimeframe] = useState({ id: '3M', days: 90 });

  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingStocks, setLoadingStocks] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadDashboardOverview = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetchMarketSummary();
      setSummary(res.data);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardOverview();
  }, [loadDashboardOverview]);

  const loadStocks = useCallback(
    async (signal) => {
      setLoadingStocks(true);
      setErrorMessage('');
      try {
        const res = await fetchLatestStocks(
          {
            search: debouncedSearch,
            sector,
            exchange,
            sortBy,
            sortOrder,
            page,
            limit,
          },
          { signal }
        );
        const items = res.data || [];
        setStocks(items);
        setPagination(res.meta?.pagination || DEFAULT_PAGINATION);
        if (items.length > 0 && !items.some((row) => row.symbol === selectedSymbol)) {
          setSelectedSymbol(items[0].symbol);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setErrorMessage(err.message);
        }
      } finally {
        setLoadingStocks(false);
      }
    },
    [debouncedSearch, sector, exchange, sortBy, sortOrder, page, limit, selectedSymbol]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadStocks(controller.signal);
    return () => controller.abort();
  }, [loadStocks]);

  useEffect(() => {
    if (!selectedSymbol) return;
    const controller = new AbortController();
    setLoadingHistory(true);
    setHistoryError('');

    const anchorDate = summary?.latestTradingDate || null;
    const startDate =
      timeframe.days && anchorDate ? subtractDaysIso(anchorDate, timeframe.days) : undefined;

    fetchStockHistory(
      selectedSymbol,
      {
        startDate,
        endDate: anchorDate || undefined,
        limit: 365,
        sortOrder: 'asc',
      },
      { signal: controller.signal }
    )
      .then((res) => {
        setSelectedTickerMeta(res.data?.ticker || null);
        setHistoryPrices(res.data?.prices || []);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setHistoryError(err.message);
        }
      })
      .finally(() => {
        setLoadingHistory(false);
      });

    return () => controller.abort();
  }, [selectedSymbol, timeframe, summary?.latestTradingDate, refreshVersion]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([loadDashboardOverview(), loadStocks()]);
      setRefreshVersion((value) => value + 1);
    } finally {
      setRefreshing(false);
    }
  }

  function handleSortChange(column) {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder(column === 'symbol' || column === 'company_name' ? 'asc' : 'desc');
    }
    setPage(1);
  }

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setSector('');
    setExchange('');
    setPage(1);
  }

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const res = await fetchLatestStocks({
        search: debouncedSearch,
        sector,
        exchange,
        sortBy,
        sortOrder,
        page: 1,
        limit: 100,
      });
      const dateTag = summary?.latestTradingDate || new Date().toISOString().slice(0, 10);
      downloadStocksCsv(res.data || [], `tickerview-stocks-${dateTag}.csv`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setExportingCsv(false);
    }
  }

  const sectorNames = (summary?.sectors || []).map((item) => item.sector);
  const selectedStockRow =
    stocks.find((row) => row.symbol === selectedSymbol) || null;

  return (
    <div className="dashboard-shell min-h-screen text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-50">
                TickerView
              </h1>
              <p className="text-xs text-slate-400">
                US equity market monitor
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 text-xs sm:w-auto sm:gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              disabled={exportingCsv}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{exportingCsv ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6">
        {errorMessage && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {errorMessage}
          </div>
        )}

        <SummaryCards summary={summary} loading={loadingSummary} />

        <div className="flex items-end justify-between border-b border-slate-200 pb-2 pt-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Market overview
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
              Watchlist analytics
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {summary?.latestTradingDate ? `Latest session ${summary.latestTradingDate}` : 'Daily EOD data'}
          </span>
        </div>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <PriceHistoryChart
              ticker={selectedTickerMeta}
              prices={historyPrices}
              timeframe={timeframe.id}
              onTimeframeChange={setTimeframe}
              loading={loadingHistory}
              error={historyError}
            />
          </div>

          <div className="space-y-6 lg:col-span-4">
            <TickerDetailPanel
              selectedStock={selectedStockRow}
              historyPrices={historyPrices}
            />
            <SectorPerformanceChart
              sectors={summary?.sectors || []}
              activeSector={sector}
              onSelectSector={(nextSector) => {
                setSector(nextSector);
                setPage(1);
              }}
            />
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Stock screener</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select a row to sync its quote details and price chart.
              </p>
            </div>
            <span className="text-xs tabular-nums text-slate-500">
              {pagination.totalItems} tracked names
            </span>
          </div>
          <FilterBar
            search={searchInput}
            onSearchChange={setSearchInput}
            sector={sector}
            onSectorChange={(nextSector) => {
              setSector(nextSector);
              setPage(1);
            }}
            exchange={exchange}
            onExchangeChange={(nextExchange) => {
              setExchange(nextExchange);
              setPage(1);
            }}
            sectors={sectorNames}
            onReset={handleResetFilters}
          />

          <StockTable
            stocks={stocks}
            selectedSymbol={selectedSymbol}
            onSelectSymbol={setSelectedSymbol}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            pagination={pagination}
            onPageChange={setPage}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
            loading={loadingStocks}
          />
        </section>
      </main>
    </div>
  );
}
