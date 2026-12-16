import { getSupabaseClient } from '../config/supabase.js';
import { AppError } from '../utils/httpErrors.js';

function throwDatabaseError(context, error) {
  throw new AppError(500, 'DATABASE_ERROR', `Database query failed (${context}).`);
}

function applyMetadataFilters(query, { sector, exchange, search }) {
  let next = query;
  if (sector) {
    next = next.eq('sector', sector);
  }
  if (exchange) {
    next = next.eq('exchange', exchange.toUpperCase());
  }
  if (search) {
    next = next.or(`symbol.ilike.%${search}%,company_name.ilike.%${search}%`);
  }
  return next;
}

function buildPaginationMeta(totalItems, page, limit) {
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export async function getHealthStatus() {
  const supabase = getSupabaseClient();

  const [{ count: tickerCount, error: tickerError }, { data: latestLogs, error: logError }] =
    await Promise.all([
      supabase.from('dim_ticker').select('ticker_id', { count: 'exact', head: true }),
      supabase
        .from('ingestion_logs')
        .select('run_id,status,start_time,end_time,records_fetched,records_loaded,records_failed')
        .order('run_id', { ascending: false })
        .limit(1),
    ]);

  if (tickerError) {
    throwDatabaseError('health ticker check', tickerError);
  }
  if (logError) {
    throwDatabaseError('health ingestion log check', logError);
  }

  return {
    status: 'ok',
    database: 'connected',
    tickerCount: tickerCount ?? 0,
    latestIngestion: latestLogs?.[0] ?? null,
    timestamp: new Date().toISOString(),
  };
}

export async function listTickers({ sector, exchange, search, page, limit, sortBy, ascending }) {
  const supabase = getSupabaseClient();
  const offset = (page - 1) * limit;

  let query = supabase
    .from('dim_ticker')
    .select('ticker_id,symbol,company_name,sector,industry,exchange,country,currency,updated_at', {
      count: 'exact',
    });

  query = applyMetadataFilters(query, { sector, exchange, search });
  query = query.order(sortBy, { ascending }).range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throwDatabaseError('list tickers', error);
  }

  return {
    items: data ?? [],
    pagination: buildPaginationMeta(count ?? 0, page, limit),
  };
}

export async function listLatestStocks({ sector, exchange, search, page, limit, sortBy, ascending }) {
  const supabase = getSupabaseClient();
  const offset = (page - 1) * limit;

  let query = supabase
    .from('v_latest_stock_prices')
    .select(
      'price_id,ticker_id,symbol,company_name,sector,industry,exchange,country,currency,trading_date,open_price,high_price,low_price,close_price,volume,previous_close,price_change,percentage_change,updated_at',
      { count: 'exact' }
    );

  query = applyMetadataFilters(query, { sector, exchange, search });
  query = query
    .order(sortBy, { ascending, nullsFirst: false })
    .order('symbol', { ascending: true })
    .range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throwDatabaseError('list latest stocks', error);
  }

  return {
    items: data ?? [],
    pagination: buildPaginationMeta(count ?? 0, page, limit),
  };
}

export async function getMarketSummary() {
  const supabase = getSupabaseClient();

  const [{ data: rows, error: rowsError }, { data: latestLogs, error: logError }] =
    await Promise.all([
      supabase
        .from('v_latest_stock_prices')
        .select(
          'ticker_id,symbol,company_name,sector,exchange,trading_date,close_price,previous_close,price_change,percentage_change,volume'
        ),
      supabase
        .from('ingestion_logs')
        .select('run_id,status,start_time,end_time,records_fetched,records_loaded,records_failed')
        .order('run_id', { ascending: false })
        .limit(1),
    ]);

  if (rowsError) {
    throwDatabaseError('market summary prices', rowsError);
  }
  if (logError) {
    throwDatabaseError('market summary ingestion log', logError);
  }

  const items = rows ?? [];
  let advancers = 0;
  let decliners = 0;
  let unchanged = 0;
  let totalVolume = 0;
  let pctSum = 0;
  let pctCount = 0;
  let latestTradingDate = null;
  const sectorStats = new Map();

  for (const row of items) {
    if (!latestTradingDate || row.trading_date > latestTradingDate) {
      latestTradingDate = row.trading_date;
    }

    const change = row.price_change === null ? null : Number(row.price_change);
    const pct = row.percentage_change === null ? null : Number(row.percentage_change);
    totalVolume += Number(row.volume || 0);

    if (change !== null) {
      if (change > 0) advancers += 1;
      else if (change < 0) decliners += 1;
      else unchanged += 1;
    }

    if (pct !== null && Number.isFinite(pct)) {
      pctSum += pct;
      pctCount += 1;
    }

    const sectorName = row.sector || 'Other';
    const currentSector = sectorStats.get(sectorName) || {
      sector: sectorName,
      tickerCount: 0,
      pctSum: 0,
      pctCount: 0,
      totalVolume: 0,
    };
    currentSector.tickerCount += 1;
    currentSector.totalVolume += Number(row.volume || 0);
    if (pct !== null && Number.isFinite(pct)) {
      currentSector.pctSum += pct;
      currentSector.pctCount += 1;
    }
    sectorStats.set(sectorName, currentSector);
  }

  const ranked = items
    .filter((row) => row.percentage_change !== null)
    .map((row) => ({
      ...row,
      percentage_change: Number(row.percentage_change),
      price_change: row.price_change === null ? null : Number(row.price_change),
      close_price: Number(row.close_price),
    }));

  const topGainers = ranked.filter((row) => row.percentage_change > 0)
    .sort((a, b) => b.percentage_change - a.percentage_change)
    .slice(0, 5);
  const topLosers = ranked.filter((row) => row.percentage_change < 0)
    .sort((a, b) => a.percentage_change - b.percentage_change)
    .slice(0, 5);

  const sectors = Array.from(sectorStats.values())
    .map((entry) => ({
      sector: entry.sector,
      tickerCount: entry.tickerCount,
      averagePercentageChange:
        entry.pctCount > 0 ? Number((entry.pctSum / entry.pctCount).toFixed(4)) : null,
      totalVolume: entry.totalVolume,
    }))
    .sort((a, b) => a.sector.localeCompare(b.sector));

  return {
    latestTradingDate,
    totalTickers: items.length,
    advancers,
    decliners,
    unchanged,
    averagePercentageChange: pctCount > 0 ? Number((pctSum / pctCount).toFixed(4)) : null,
    totalVolume,
    topGainers,
    topLosers,
    sectors,
    latestIngestion: latestLogs?.[0] ?? null,
  };
}

export async function getStockHistory({ symbol, startDate, endDate, page, limit, ascending }) {
  const supabase = getSupabaseClient();
  const offset = (page - 1) * limit;

  const { data: tickerRows, error: tickerError } = await supabase
    .from('dim_ticker')
    .select('ticker_id,symbol,company_name,sector,industry,exchange,country,currency')
    .eq('symbol', symbol)
    .limit(1);

  if (tickerError) {
    throwDatabaseError('lookup ticker symbol', tickerError);
  }

  const ticker = tickerRows?.[0];
  if (!ticker) {
    throw new AppError(404, 'TICKER_NOT_FOUND', `Ticker '${symbol}' was not found.`);
  }

  let query = supabase
    .from('v_daily_stock_prices')
    .select(
      'price_id,trading_date,open_price,high_price,low_price,close_price,volume,previous_close,price_change,percentage_change,updated_at',
      { count: 'exact' }
    )
    .eq('ticker_id', ticker.ticker_id);

  if (startDate) {
    query = query.gte('trading_date', startDate);
  }
  if (endDate) {
    query = query.lte('trading_date', endDate);
  }

  query = query
    .order('trading_date', { ascending })
    .range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throwDatabaseError('stock price history', error);
  }

  return {
    ticker,
    items: data ?? [],
    pagination: buildPaginationMeta(count ?? 0, page, limit),
  };
}
