import type { BuiltinMetricKey } from '@app/shared';

type BuiltinMetricSpec = {
  key: BuiltinMetricKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  integer?: boolean;
  // Computed by the server, never accepted from the client.
  computed?: boolean;
};

// Order matters: it is the order shown in selectors and CSV columns.
const BUILTIN_METRICS: readonly BuiltinMetricSpec[] = [
  { key: 'weightKg', label: 'Peso', unit: 'kg', min: 20, max: 350 },
  { key: 'bmi', label: 'IMC', unit: 'kg/m²', min: 5, max: 100, computed: true },
  { key: 'bodyFatPct', label: 'Grasa corporal', unit: '%', min: 1, max: 75 },
  { key: 'visceralFat', label: 'Grasa visceral', unit: 'nivel', min: 1, max: 60 },
  { key: 'muscleMassKg', label: 'Masa muscular', unit: 'kg', min: 5, max: 200 },
  { key: 'musclePct', label: 'Músculo', unit: '%', min: 5, max: 90 },
  { key: 'bodyAge', label: 'Edad corporal', unit: 'años', min: 10, max: 120, integer: true },
  { key: 'basalMetabolismKcal', label: 'Metabolismo basal', unit: 'kcal', min: 500, max: 5000, integer: true },
  { key: 'dailyCaloriesKcal', label: 'Calorías diarias', unit: 'kcal', min: 800, max: 6000, integer: true },
  { key: 'waistCm', label: 'Cintura', unit: 'cm', min: 30, max: 250 },
  { key: 'abdomenCm', label: 'Abdomen', unit: 'cm', min: 30, max: 250 },
  { key: 'hipCm', label: 'Cadera', unit: 'cm', min: 30, max: 250 },
  { key: 'chestCm', label: 'Pecho', unit: 'cm', min: 30, max: 250 },
  { key: 'armCm', label: 'Brazo', unit: 'cm', min: 10, max: 100 },
  { key: 'thighCm', label: 'Muslo', unit: 'cm', min: 20, max: 150 },
  { key: 'calfCm', label: 'Pantorrilla', unit: 'cm', min: 15, max: 100 },
];

const BUILTIN_METRIC_KEYS = BUILTIN_METRICS.map((metric) => metric.key);
// Keys a client may send (everything except the computed ones).
const INPUT_METRICS = BUILTIN_METRICS.filter((metric) => !metric.computed);

const MEASUREMENT_NOTES_MAX = 1000;
const MAX_CUSTOM_VALUES = 20;
const CUSTOM_VALUE_ABS_MAX = 1_000_000;
const METRIC_LABEL_MAX = 40;
const METRIC_UNIT_MAX = 15;
const MIN_MEASUREMENT_DATE = '2000-01-01';
const APP_TIMEZONE = 'America/Mexico_City';
const MAX_SERIES_POINTS = 1000;
const PATIENT_EXPORT_MAX = 5000;
const EXPORT_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 10 };
const CUSTOM_METRIC_PREFIX = 'custom:';

export {
  APP_TIMEZONE,
  BUILTIN_METRICS,
  BUILTIN_METRIC_KEYS,
  CUSTOM_METRIC_PREFIX,
  CUSTOM_VALUE_ABS_MAX,
  EXPORT_RATE_LIMIT,
  INPUT_METRICS,
  MAX_CUSTOM_VALUES,
  MAX_SERIES_POINTS,
  MEASUREMENT_NOTES_MAX,
  METRIC_LABEL_MAX,
  METRIC_UNIT_MAX,
  MIN_MEASUREMENT_DATE,
  PATIENT_EXPORT_MAX,
};
export type { BuiltinMetricSpec };
