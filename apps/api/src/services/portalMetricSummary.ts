import type { PortalMeasurements, PortalMetric, PortalSummaryMetricKey } from '@app/shared';
import { PORTAL_SUMMARY_METRICS } from '../config/portal';
import type { DatedValues } from './trackingAnalytics';

const round2 = (value: number): number => Math.round(value * 100) / 100;

// records come oldest first. A measure that was skipped in a record is looked for in the others.
const metricOf = (records: readonly DatedValues[], key: PortalSummaryMetricKey): PortalMetric | null => {
  const taken = records.flatMap(({ values }) => {
    const value = values[key];
    return typeof value === 'number' ? [value] : [];
  });
  const latest = taken.at(-1);
  if (latest === undefined) return null;
  return { value: latest, change: taken.length > 1 ? round2(latest - (taken[0] as number)) : null };
};

// "Mi resumen": the nine measures and nothing else of a record.
const buildMetricSummary = (records: readonly DatedValues[]): PortalMeasurements => ({
  firstDate: records[0]?.date ?? null,
  latestDate: records.at(-1)?.date ?? null,
  metrics: Object.fromEntries(PORTAL_SUMMARY_METRICS.map((key) => [key, metricOf(records, key)])) as PortalMeasurements['metrics'],
});

export { buildMetricSummary };
