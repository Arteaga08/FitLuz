import type { MetricCatalogDto } from '@app/shared';
import { PATIENT_PDF_EVOLUTION_MAX, PATIENT_PDF_METRICS } from '../../config/pdf';
import { EMPTY_VALUE, formatChange, formatDay, formatNumber } from '../../utils/pdfFormat';
import { readMetric } from '../trackingAnalytics';
import type { DatedValues } from '../trackingAnalytics';
import type { PdfTable } from './types';

type ProgressItem = { label: string; value: string; change: string | null };
type ProgressView = { date: string; previousDate: string | null; items: ProgressItem[]; evolution: PdfTable | null };

// `history` comes oldest first. The change is always against the measurement right before the last one.
const buildProgress = (history: readonly DatedValues[], catalog: MetricCatalogDto): ProgressView | null => {
  const latest = history.at(-1);
  if (!latest) return null;
  const previous = history.at(-2);
  const metrics = PATIENT_PDF_METRICS.flatMap((key) => catalog.builtin.filter((metric) => metric.key === key));

  const items = metrics.flatMap(({ key, label, unit }): ProgressItem[] => {
    const value = readMetric(latest.values, key);
    if (value === undefined) return [];
    const before = previous ? readMetric(previous.values, key) : undefined;
    const change = before === undefined ? null : formatChange(value - before);
    return [{ label, value: `${formatNumber(value)} ${unit}`, change }];
  });

  const recent = history.slice(-PATIENT_PDF_EVOLUTION_MAX);
  const shown = metrics.filter(({ key }) => recent.some(({ values }) => readMetric(values, key) !== undefined));
  const evolution: PdfTable | null = previous
    ? {
        columns: ['Fecha', ...shown.map(({ label, unit }) => `${label} (${unit})`)],
        rows: recent.map(({ date, values }) => [
          formatDay(date),
          ...shown.map(({ key }) => {
            const value = readMetric(values, key);
            return value === undefined ? EMPTY_VALUE : formatNumber(value);
          }),
        ]),
      }
    : null;

  return { date: formatDay(latest.date), previousDate: previous ? formatDay(previous.date) : null, items, evolution };
};

export { buildProgress };
export type { ProgressItem, ProgressView };
