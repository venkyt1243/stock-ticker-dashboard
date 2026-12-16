import { AppError } from './httpErrors.js';

const SYMBOL_REGEX = /^[A-Z0-9.-]{1,10}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parsePagination(query, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const rawPage = query.page ?? '1';
  const rawLimit = query.limit ?? String(defaultLimit);

  const page = Number(rawPage);
  const limit = Number(rawLimit);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, 'INVALID_PAGINATION', "'page' must be a positive integer.");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw new AppError(
      400,
      'INVALID_PAGINATION',
      `'limit' must be an integer between 1 and ${maxLimit}.`
    );
  }

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function parseSort(query, allowedColumns, defaultSortBy, defaultSortOrder = 'asc') {
  const sortBy = String(query.sortBy || defaultSortBy).trim();
  const sortOrder = String(query.sortOrder || defaultSortOrder).trim().toLowerCase();

  if (!allowedColumns.includes(sortBy)) {
    throw new AppError(
      400,
      'INVALID_SORT',
      `'sortBy' must be one of: ${allowedColumns.join(', ')}.`
    );
  }

  if (sortOrder !== 'asc' && sortOrder !== 'desc') {
    throw new AppError(400, 'INVALID_SORT', "'sortOrder' must be 'asc' or 'desc'.");
  }

  return {
    sortBy,
    sortOrder,
    ascending: sortOrder === 'asc',
  };
}

export function parseSymbol(rawSymbol) {
  const symbol = String(rawSymbol || '').trim().toUpperCase();
  if (!SYMBOL_REGEX.test(symbol)) {
    throw new AppError(400, 'INVALID_SYMBOL', 'Ticker symbol must be 1-10 alphanumeric characters.');
  }
  return symbol;
}

export function parseIsoDate(rawDate, fieldName) {
  if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') {
    return null;
  }

  const value = String(rawDate).trim();
  if (!ISO_DATE_REGEX.test(value)) {
    throw new AppError(400, 'INVALID_DATE', `'${fieldName}' must use YYYY-MM-DD format.`);
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, 'INVALID_DATE', `'${fieldName}' is not a valid calendar date.`);
  }

  return value;
}

export function parseOptionalFilterText(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return null;
  }
  const cleaned = String(rawValue).trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeSearch(rawSearch) {
  const cleaned = parseOptionalFilterText(rawSearch);
  if (!cleaned) {
    return null;
  }
  // Strip characters that carry special syntax meaning in PostgREST .or() filters
  const safe = cleaned.replace(/[,()*%]/g, '').trim();
  return safe.length > 0 ? safe : null;
}
