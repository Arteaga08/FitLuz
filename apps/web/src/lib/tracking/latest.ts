import type { MeasurementDto } from '@app/shared';
import { METRICS, type Metric } from './metrics';

type LatestRow = { metric: Metric; value: number | null; diff: number | null };
type Latest = { date: string; previousDate: string | null; rows: LatestRow[] };

const round2 = (value: number) => Math.round(value * 100) / 100;

/** `measurements` newest first, as the API sends them. */
const latestAgainstPrevious = ([latest, previous]: readonly MeasurementDto[]): Latest | null => {
  if (!latest) return null;
  return {
    date: latest.date,
    previousDate: previous?.date ?? null,
    rows: METRICS.map((metric) => {
      const value = latest[metric.key] ?? null;
      const before = previous?.[metric.key] ?? null;
      return { metric, value, diff: value !== null && before !== null ? round2(value - before) : null };
    }),
  };
};

export { latestAgainstPrevious };
export type { Latest, LatestRow };
