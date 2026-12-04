import type { ComparisonDto, ComparisonRow, MeasurementValues, MetricCatalogDto, SeriesPoint } from '@app/shared';
import { CUSTOM_METRIC_PREFIX } from '../config/tracking';

// Pure functions over decrypted values: no database, no clock.
type DatedValues = { date: string; values: MeasurementValues };

const round2 = (value: number): number => Math.round(value * 100) / 100;

// `metricKey` is a built-in key (weightKg, bmi, ...) or custom:<definitionId>. Undefined = not recorded.
const readMetric = (values: MeasurementValues, metricKey: string): number | undefined => {
  if (metricKey.startsWith(CUSTOM_METRIC_PREFIX)) {
    const id = metricKey.slice(CUSTOM_METRIC_PREFIX.length);
    return values.custom.find((entry) => entry.definitionId === id)?.value;
  }
  const value = (values as unknown as Record<string, unknown>)[metricKey];
  return typeof value === 'number' ? value : undefined;
};

const buildSeries = (measurements: readonly DatedValues[], metricKey: string): SeriesPoint[] =>
  measurements
    .map(({ date, values }) => ({ date, value: readMetric(values, metricKey) }))
    .filter((point): point is SeriesPoint => point.value !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));

type MetricRef = { key: string; label: string; unit: string };

// Built-in metrics first (catalog order), then custom ones. Archived customs are in the catalog on purpose.
const catalogRefs = (catalog: MetricCatalogDto): MetricRef[] => [
  ...catalog.builtin.map(({ key, label, unit }) => ({ key, label, unit })),
  ...catalog.custom.map(({ id, label, unit }) => ({ key: `${CUSTOM_METRIC_PREFIX}${id}`, label, unit })),
];

const buildComparison = (from: DatedValues, to: DatedValues, catalog: MetricCatalogDto): ComparisonDto => {
  const rows: ComparisonRow[] = [];
  for (const { key, label, unit } of catalogRefs(catalog)) {
    const fromValue = readMetric(from.values, key) ?? null;
    const toValue = readMetric(to.values, key) ?? null;
    if (fromValue === null && toValue === null) continue;
    const diff = fromValue !== null && toValue !== null ? round2(toValue - fromValue) : null;
    rows.push({ key, label, unit, fromValue, toValue, diff });
  }
  return { from: from.date, to: to.date, rows };
};

export { buildComparison, buildSeries, catalogRefs, readMetric };
export type { DatedValues, MetricRef };
