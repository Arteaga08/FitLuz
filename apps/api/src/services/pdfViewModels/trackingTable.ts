import type { MetricCatalogDto } from '@app/shared';
import { EMPTY_VALUE, formatChange, formatDay, formatNumber } from '../../utils/pdfFormat';
import { catalogRefs, readMetric } from '../trackingAnalytics';
import type { DatedValues } from '../trackingAnalytics';
import type { PdfTable } from './types';

// Metric columns per table: more than this does not fit on a landscape page.
const COLUMNS_PER_TABLE = 8;

type Column = { header: string; read: (entry: DatedValues) => number | undefined };

const buildColumns = (history: readonly DatedValues[], catalog: MetricCatalogDto): Column[] => {
  const toColumn = ({ key, label, unit }: { key: string; label: string; unit: string }): Column => ({
    header: `${label} (${unit})`,
    read: ({ values }) => readMetric(values, key),
  });
  const used = (column: Column): boolean => history.some((entry) => column.read(entry) !== undefined);
  const builtinCount = catalog.builtin.length;
  const refs = catalogRefs(catalog);
  const height: Column = { header: 'Estatura (cm)', read: ({ values }) => values.heightCmSnapshot };
  return [
    ...refs.slice(0, builtinCount).map(toColumn).filter(used),
    height,
    ...refs.slice(builtinCount).map(toColumn).filter(used),
  ];
};

// First to last time the metric was recorded; with a single value there is nothing to compare.
const changeOf = (history: readonly DatedValues[], column: Column): string => {
  const values = history.map(column.read).filter((value): value is number => value !== undefined);
  return values.length < 2 ? EMPTY_VALUE : formatChange((values.at(-1) as number) - (values[0] as number));
};

// Notes are left out on purpose: they stay in the CSV export.
const buildTrackingTables = (history: readonly DatedValues[], catalog: MetricCatalogDto): PdfTable[] => {
  if (history.length === 0) return [];
  const columns = buildColumns(history, catalog);
  const tables: PdfTable[] = [];
  for (let start = 0; start < columns.length; start += COLUMNS_PER_TABLE) {
    const group = columns.slice(start, start + COLUMNS_PER_TABLE);
    tables.push({
      columns: ['Fecha', ...group.map((column) => column.header)],
      rows: history.map((entry) => [
        formatDay(entry.date),
        ...group.map((column) => {
          const value = column.read(entry);
          return value === undefined ? EMPTY_VALUE : formatNumber(value);
        }),
      ]),
      footer: ['Cambio', ...group.map((column) => changeOf(history, column))],
    });
  }
  return tables;
};

export { buildTrackingTables };
