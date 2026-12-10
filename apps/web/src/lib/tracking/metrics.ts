import { messages } from '@/lib/messages/es-MX';

// The nine measures of the record, in the order of the spec. Limits mirror the API (config/tracking.ts).
type MetricKey =
  | 'weightKg'
  | 'bodyFatPct'
  | 'visceralFat'
  | 'bmi'
  | 'musclePct'
  | 'basalMetabolismKcal'
  | 'waistCm'
  | 'abdomenCm'
  | 'hipCm';

/** The ones she types: the server computes the BMI. */
type InputMetricKey = Exclude<MetricKey, 'bmi'>;

type Metric = {
  key: MetricKey;
  label: string;
  /** Empty for the ones that carry none on screen. */
  unit: string;
  min: number;
  max: number;
  /** Decimals always shown, so a column lines up. */
  decimals: 0 | 1;
  integer?: boolean;
  computed?: boolean;
};

const names = messages.tracking.metrics;

const METRICS: readonly Metric[] = [
  { key: 'weightKg', label: names.weightKg, unit: 'kg', min: 20, max: 350, decimals: 1 },
  { key: 'bodyFatPct', label: names.bodyFatPct, unit: '%', min: 1, max: 75, decimals: 1 },
  { key: 'visceralFat', label: names.visceralFat, unit: '', min: 1, max: 60, decimals: 0 },
  { key: 'bmi', label: names.bmi, unit: '', min: 5, max: 100, decimals: 1, computed: true },
  { key: 'musclePct', label: names.musclePct, unit: '%', min: 5, max: 90, decimals: 1 },
  { key: 'basalMetabolismKcal', label: names.basalMetabolismKcal, unit: 'kcal', min: 500, max: 5000, decimals: 0, integer: true },
  { key: 'waistCm', label: names.waistCm, unit: 'cm', min: 30, max: 250, decimals: 0 },
  { key: 'abdomenCm', label: names.abdomenCm, unit: 'cm', min: 30, max: 250, decimals: 0 },
  { key: 'hipCm', label: names.hipCm, unit: 'cm', min: 30, max: 250, decimals: 0 },
];

const INPUT_METRICS = METRICS.filter((metric): metric is Metric & { key: InputMetricKey } => !metric.computed);

const metricOf = (key: MetricKey): Metric => METRICS.find((metric) => metric.key === key)!;

export { INPUT_METRICS, metricOf, METRICS };
export type { InputMetricKey, Metric, MetricKey };
