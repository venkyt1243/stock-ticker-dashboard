import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../utils/httpErrors.js';
import {
  parseIsoDate,
  parsePagination,
  parseSort,
  parseSymbol,
  sanitizeSearch,
} from '../utils/queryValidation.js';

test('parsePagination uses defaults and validates bounds', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 20, offset: 0 });
  assert.deepEqual(parsePagination({ page: '2', limit: '10' }), {
    page: 2,
    limit: 10,
    offset: 10,
  });

  assert.throws(() => parsePagination({ page: '0' }), AppError);
  assert.throws(() => parsePagination({ limit: '101' }), AppError);
  assert.throws(() => parsePagination({ page: 'abc' }), AppError);
});

test('parseSort enforces whitelisted columns and sortOrder', () => {
  assert.deepEqual(
    parseSort({ sortBy: 'percentage_change', sortOrder: 'DESC' }, ['symbol', 'percentage_change'], 'symbol'),
    { sortBy: 'percentage_change', sortOrder: 'desc', ascending: false }
  );

  assert.throws(
    () => parseSort({ sortBy: 'password' }, ['symbol', 'close_price'], 'symbol'),
    AppError
  );
  assert.throws(
    () => parseSort({ sortOrder: 'sideways' }, ['symbol'], 'symbol'),
    AppError
  );
});

test('parseSymbol normalizes valid symbols and rejects invalid ones', () => {
  assert.equal(parseSymbol(' aapl '), 'AAPL');
  assert.equal(parseSymbol('brk.b'), 'BRK.B');
  assert.throws(() => parseSymbol(''), AppError);
  assert.throws(() => parseSymbol('AAPL;DROP'), AppError);
});

test('parseIsoDate validates format and real calendar dates', () => {
  assert.equal(parseIsoDate(undefined, 'startDate'), null);
  assert.equal(parseIsoDate('2026-12-15', 'startDate'), '2026-12-15');
  assert.throws(() => parseIsoDate('12-15-2026', 'startDate'), AppError);
  assert.throws(() => parseIsoDate('2026-02-30', 'startDate'), AppError);
});

test('sanitizeSearch strips filter control characters', () => {
  assert.equal(sanitizeSearch('  Apple, (Inc)%* '), 'Apple Inc');
  assert.equal(sanitizeSearch('   '), null);
});
