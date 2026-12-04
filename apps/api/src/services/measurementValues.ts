import type { BuiltinMetricKey, CustomValue, MeasurementValues } from '@app/shared';
import { INPUT_METRICS } from '../config/tracking';
import { computeBmi } from '../utils/bmi';

type OptionalMetricKey = Exclude<BuiltinMetricKey, 'weightKg' | 'bmi'>;

// bmi and heightCmSnapshot are never part of the input: the server owns them.
type MeasurementCreateInput = { date: string; weightKg: number; custom?: CustomValue[]; notes?: string } & {
  [K in OptionalMetricKey]?: number;
};
// `null` clears an optional field. The weight and the date cannot be cleared.
type MeasurementUpdateInput = { date?: string; weightKg?: number; custom?: CustomValue[] | null; notes?: string | null } & {
  [K in OptionalMetricKey]?: number | null;
};

const OPTIONAL_KEYS = INPUT_METRICS.map((metric) => metric.key).filter(
  (key): key is OptionalMetricKey => key !== 'weightKg',
);

const buildValues = (input: MeasurementCreateInput, heightCm: number): MeasurementValues => {
  const values: MeasurementValues = {
    weightKg: input.weightKg,
    bmi: computeBmi(input.weightKg, heightCm),
    heightCmSnapshot: heightCm,
    custom: input.custom ?? [],
    notes: input.notes ?? '',
  };
  for (const key of OPTIONAL_KEYS) {
    const value = input[key];
    if (typeof value === 'number') values[key] = value;
  }
  return values;
};

// Applies a partial update on top of the stored values. The height copy stays as it was when the record was made.
const mergeValues = (current: MeasurementValues, input: MeasurementUpdateInput): MeasurementValues => {
  const merged: MeasurementValues = { ...current };
  if (input.weightKg !== undefined) merged.weightKg = input.weightKg;
  for (const key of OPTIONAL_KEYS) {
    const value = input[key];
    if (value === null) delete merged[key];
    else if (value !== undefined) merged[key] = value;
  }
  if (input.custom !== undefined) merged.custom = input.custom ?? [];
  if (input.notes !== undefined) merged.notes = input.notes ?? '';
  merged.bmi = computeBmi(merged.weightKg, merged.heightCmSnapshot);
  return merged;
};

// Field names only, for the audit log.
const providedFields = (input: object): string[] =>
  Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key);

export { buildValues, mergeValues, providedFields };
export type { MeasurementCreateInput, MeasurementUpdateInput };
