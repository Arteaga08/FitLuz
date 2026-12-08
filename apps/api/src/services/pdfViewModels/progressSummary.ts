import type { MetricCatalogDto } from '@app/shared';
import { PATIENT_PDF_METRICS } from '../../config/pdf';
import { formatChange, formatDay, formatNumber, formatShortDay } from '../../utils/pdfFormat';
import { readMetric } from '../trackingAnalytics';
import type { DatedValues } from '../trackingAnalytics';

type ProgressRow = { label: string; unit: string; before: string | null; now: string; change: string | null };
type ConsultationDate = { date: string; shortDate: string };
type ProgressView = {
  current: ConsultationDate;
  previous: ConsultationDate | null;
  rows: ProgressRow[];
  dailyCalories: string | null;
};

const toDate = ({ date }: DatedValues): ConsultationDate => ({ date: formatDay(date), shortDate: formatShortDay(date) });

// `history` comes oldest first. The patient sees the last consultation against the one right before it.
const buildProgress = (history: readonly DatedValues[], catalog: MetricCatalogDto): ProgressView | null => {
  const latest = history.at(-1);
  if (!latest) return null;
  const previous = history.at(-2);
  const metrics = PATIENT_PDF_METRICS.flatMap((key) => catalog.builtin.filter((metric) => metric.key === key));

  const rows = metrics.flatMap(({ key, label, unit }): ProgressRow[] => {
    const value = readMetric(latest.values, key);
    if (value === undefined) return [];
    const before = previous ? readMetric(previous.values, key) : undefined;
    return [
      {
        label,
        unit,
        before: before === undefined ? null : formatNumber(before),
        now: formatNumber(value),
        change: before === undefined ? null : formatChange(value - before),
      },
    ];
  });

  const calories = readMetric(latest.values, 'dailyCaloriesKcal');
  return {
    current: toDate(latest),
    previous: previous ? toDate(previous) : null,
    rows,
    dailyCalories: calories === undefined ? null : formatNumber(calories),
  };
};

export { buildProgress };
export type { ProgressRow, ProgressView };
