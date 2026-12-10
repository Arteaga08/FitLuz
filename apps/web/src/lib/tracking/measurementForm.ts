import type { MeasurementDto } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';
import { INPUT_METRICS, type InputMetricKey, type Metric } from './metrics';

// The same rules as the API, so each problem shows next to its field. The API still has the last word.
const NOTES_LIMIT = 1000;
const MIN_MEASUREMENT_DATE = '2000-01-01';
const MARKUP_PATTERN = /<\s*[a-z!/?]/i;
// A comma is taken as the decimal point only when it cannot be a thousands separator.
const NUMBER_PATTERN = /^\d+(\.\d+|,\d{1,2})?$/;

type MeasurementFormValues = { date: string; notes: string } & Record<InputMetricKey, string>;
type MeasurementFormErrors = Partial<Record<keyof MeasurementFormValues, string>>;

type MeasurementInput = { date: string; weightKg: number; notes?: string } & Partial<Record<InputMetricKey, number>>;
type MeasurementChanges = { date?: string; notes?: string } & Partial<Record<InputMetricKey, number | null>>;

const toNumber = (text: string) => {
  const value = text.trim();
  return NUMBER_PATTERN.test(value) ? Number(value.replace(',', '.')) : NaN;
};

const formOf = (date: string, notes: string, read: (key: InputMetricKey) => string): MeasurementFormValues => ({
  date,
  notes,
  ...(Object.fromEntries(INPUT_METRICS.map(({ key }) => [key, read(key)])) as Record<InputMetricKey, string>),
});

const emptyMeasurementForm = (today: string) => formOf(today, '', () => '');

const toMeasurementForm = (saved: MeasurementDto) =>
  formOf(saved.date, saved.notes, (key) => String(saved[key] ?? ''));

const checkNumber = (metric: Metric, text: string): string | undefined => {
  const { errors } = messages.tracking.form;
  const value = toNumber(text);
  if (Number.isNaN(value)) return errors.number;
  if (value < metric.min || value > metric.max) return errors.range(metric.min, metric.max);
  if (metric.integer && !Number.isInteger(value)) return errors.integer;
  return Math.abs(value * 100 - Math.round(value * 100)) > 1e-6 ? errors.decimals : undefined;
};

const validateMeasurement = (values: MeasurementFormValues, today: string): MeasurementFormErrors => {
  const { errors } = messages.tracking.form;
  const found: MeasurementFormErrors = {};

  if (!values.date) found.date = errors.date;
  else if (values.date > today) found.date = errors.future;
  else if (values.date < MIN_MEASUREMENT_DATE) found.date = errors.date;

  for (const metric of INPUT_METRICS) {
    const text = values[metric.key];
    if (!text.trim()) {
      if (metric.key === 'weightKg') found.weightKg = errors.weight;
      continue;
    }
    const problem = checkNumber(metric, text);
    if (problem) found[metric.key] = problem;
  }

  if (values.notes.trim().length > NOTES_LIMIT) found.notes = errors.tooLong(NOTES_LIMIT);
  else if (MARKUP_PATTERN.test(values.notes)) found.notes = errors.markup;
  return found;
};

/** Call only with values that passed `validateMeasurement`. */
const toCreateInput = (values: MeasurementFormValues): MeasurementInput => {
  const input: MeasurementInput = { date: values.date, weightKg: toNumber(values.weightKg) };
  for (const { key } of INPUT_METRICS) if (values[key].trim()) input[key] = toNumber(values[key]);
  const notes = values.notes.trim();
  if (notes) input.notes = notes;
  return input;
};

/** Only what changed: the rest of the record, including what this screen does not show, stays as it is. */
const toChanges = (values: MeasurementFormValues, saved: MeasurementDto): MeasurementChanges => {
  const changes: MeasurementChanges = {};
  if (values.date !== saved.date) changes.date = values.date;
  for (const { key } of INPUT_METRICS) {
    const next = values[key].trim() ? toNumber(values[key]) : null;
    if (next !== (saved[key] ?? null)) changes[key] = next;
  }
  const notes = values.notes.trim();
  if (notes !== saved.notes) changes.notes = notes;
  return changes;
};

export {
  emptyMeasurementForm,
  MIN_MEASUREMENT_DATE,
  NOTES_LIMIT,
  toChanges,
  toCreateInput,
  toMeasurementForm,
  validateMeasurement,
};
export type { MeasurementChanges, MeasurementFormErrors, MeasurementFormValues, MeasurementInput };
