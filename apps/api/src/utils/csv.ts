type CsvCell = string | number | null | undefined;
// What an export service hands to the controller: the file content and a filename without personal data.
type CsvFile = { csv: string; filename: string };

const BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

// Spreadsheet formula injection: text that starts with a formula character gets a leading apostrophe.
// Numbers are rendered from the number itself, so a negative value is never mistaken for text.
const toCell = (cell: CsvCell): string => {
  if (cell === null || cell === undefined) return '""';
  const text = typeof cell === 'number' ? String(cell) : FORMULA_START.test(cell) ? `'${cell}` : cell;
  return `"${text.replace(/"/g, '""')}"`;
};

const toLine = (cells: readonly CsvCell[]): string => `${cells.map(toCell).join(',')}\r\n`;

// UTF-8 with BOM (Excel reads accents correctly), CRLF, every field quoted (RFC 4180).
const toCsv = (headers: readonly string[], rows: readonly (readonly CsvCell[])[]): string =>
  BOM + toLine(headers) + rows.map(toLine).join('');

export { toCsv };
export type { CsvCell, CsvFile };
