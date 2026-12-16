const CSV_COLUMNS = [
  'symbol',
  'company_name',
  'sector',
  'industry',
  'exchange',
  'currency',
  'trading_date',
  'open_price',
  'high_price',
  'low_price',
  'close_price',
  'previous_close',
  'price_change',
  'percentage_change',
  'volume',
];

function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStocksCsv(rows) {
  const header = CSV_COLUMNS.join(',');
  const lines = rows.map((row) =>
    CSV_COLUMNS.map((col) => escapeCsvCell(row[col])).join(',')
  );
  return [header, ...lines].join('\r\n');
}

export function downloadStocksCsv(rows, filename) {
  const csv = buildStocksCsv(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
