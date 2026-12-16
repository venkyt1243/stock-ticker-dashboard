import * as stocksService from '../services/stocksService.js';
import { AppError } from '../utils/httpErrors.js';
import {
  parseIsoDate,
  parseOptionalFilterText,
  parsePagination,
  parseSort,
  parseSymbol,
  sanitizeSearch,
} from '../utils/queryValidation.js';

const TICKER_SORT_COLUMNS = ['symbol', 'company_name', 'sector', 'exchange'];
const LATEST_STOCK_SORT_COLUMNS = [
  'symbol',
  'company_name',
  'sector',
  'trading_date',
  'close_price',
  'price_change',
  'percentage_change',
  'volume',
];

export async function healthCheck(_req, res, next) {
  try {
    const data = await stocksService.getHealthStatus();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getTickers(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const { sortBy, sortOrder, ascending } = parseSort(
      req.query,
      TICKER_SORT_COLUMNS,
      'symbol',
      'asc'
    );
    const sector = parseOptionalFilterText(req.query.sector);
    const exchange = parseOptionalFilterText(req.query.exchange);
    const search = sanitizeSearch(req.query.search);

    const result = await stocksService.listTickers({
      sector,
      exchange,
      search,
      page,
      limit,
      sortBy,
      ascending,
    });

    res.json({
      data: result.items,
      meta: {
        pagination: result.pagination,
        filters: { sector, exchange, search },
        sort: { sortBy, sortOrder },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getLatestStocks(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const { sortBy, sortOrder, ascending } = parseSort(
      req.query,
      LATEST_STOCK_SORT_COLUMNS,
      'symbol',
      'asc'
    );
    const sector = parseOptionalFilterText(req.query.sector);
    const exchange = parseOptionalFilterText(req.query.exchange);
    const search = sanitizeSearch(req.query.search);

    const result = await stocksService.listLatestStocks({
      sector,
      exchange,
      search,
      page,
      limit,
      sortBy,
      ascending,
    });

    res.json({
      data: result.items,
      meta: {
        pagination: result.pagination,
        filters: { sector, exchange, search },
        sort: { sortBy, sortOrder },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSummary(_req, res, next) {
  try {
    const data = await stocksService.getMarketSummary();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getHistory(req, res, next) {
  try {
    const symbol = parseSymbol(req.params.symbol);
    const startDate = parseIsoDate(req.query.startDate, 'startDate');
    const endDate = parseIsoDate(req.query.endDate, 'endDate');

    if (startDate && endDate && startDate > endDate) {
      throw new AppError(400, 'INVALID_DATE_RANGE', "'startDate' cannot be after 'endDate'.");
    }

    const { page, limit } = parsePagination(req.query, { defaultLimit: 90, maxLimit: 365 });
    const { sortOrder, ascending } = parseSort(
      req.query,
      ['trading_date'],
      'trading_date',
      'asc'
    );

    const result = await stocksService.getStockHistory({
      symbol,
      startDate,
      endDate,
      page,
      limit,
      ascending,
    });

    res.json({
      data: {
        ticker: result.ticker,
        prices: result.items,
      },
      meta: {
        pagination: result.pagination,
        filters: { symbol, startDate, endDate },
        sort: { sortBy: 'trading_date', sortOrder },
      },
    });
  } catch (err) {
    next(err);
  }
}
