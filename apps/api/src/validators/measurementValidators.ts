import Joi from 'joi';
import {
  APP_TIMEZONE,
  BUILTIN_METRIC_KEYS,
  CUSTOM_VALUE_ABS_MAX,
  INPUT_METRICS,
  MAX_CUSTOM_VALUES,
  MEASUREMENT_NOTES_MAX,
  MIN_MEASUREMENT_DATE,
} from '../config/tracking';
import type { BuiltinMetricSpec } from '../config/tracking';
import { PATIENT_STATUSES } from '../config/patients';
import { parseCalendarDay, todayInZone } from '../utils/calendarDay';
import { noMarkup } from './plainText';

const BAD_DATE = 'Escribe una fecha válida.';

// A calendar day written as YYYY-MM-DD: it must exist, not be in the future (Mexico City) and not be before 2000.
const dayField = Joi.string()
  .custom((value: string, helpers) => {
    if (!parseCalendarDay(value)) return helpers.error('day.invalid');
    if (value < MIN_MEASUREMENT_DATE) return helpers.error('day.invalid');
    if (value > todayInZone(new Date(), APP_TIMEZONE)) return helpers.error('day.future');
    return value;
  })
  .messages({
    'string.base': BAD_DATE,
    'string.empty': BAD_DATE,
    'day.invalid': BAD_DATE,
    'day.future': 'La fecha no puede ser futura.',
  });

// Same shape as dayField without the "not future" rule: used to read ranges, where a future bound is harmless.
const rangeDayField = Joi.string()
  .custom((value: string, helpers) => (parseCalendarDay(value) ? value : helpers.error('day.invalid')))
  .messages({ '*': BAD_DATE });

const reviewMessage = ({ key, label, unit }: BuiltinMetricSpec): string =>
  key === 'weightKg' ? 'Revisa el peso (kg).' : `Revisa ${label.toLowerCase()} (${unit}).`;

// Up to 2 decimals, rejected (not rounded): what the user typed is what gets saved.
const hasAtMostTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

const metricField = (spec: BuiltinMetricSpec) => {
  const message = reviewMessage(spec);
  let schema = Joi.number().min(spec.min).max(spec.max);
  if (spec.integer) schema = schema.integer();
  return schema
    .custom((value: number, helpers) => (hasAtMostTwoDecimals(value) ? value : helpers.error('number.precision')))
    .messages({ '*': message });
};

const customValues = Joi.array()
  .items(
    Joi.object({
      definitionId: Joi.string().hex().length(24).required(),
      value: Joi.number().min(-CUSTOM_VALUE_ABS_MAX).max(CUSTOM_VALUE_ABS_MAX).required(),
    }).messages({ '*': 'Revisa los valores de tus métricas.' }),
  )
  .max(MAX_CUSTOM_VALUES)
  .unique('definitionId')
  .messages({
    'array.max': `Puedes registrar hasta ${MAX_CUSTOM_VALUES} métricas propias por registro.`,
    'array.unique': 'Una métrica no puede repetirse en el mismo registro.',
    'array.base': 'Revisa los valores de tus métricas.',
  });

const notesField = noMarkup(Joi.string().trim().max(MEASUREMENT_NOTES_MAX)).messages({
  'string.max': `Escribe máximo ${MEASUREMENT_NOTES_MAX} caracteres en las notas.`,
  'string.base': 'Revisa las notas.',
});

// bmi and heightCmSnapshot are deliberately absent: stripUnknown removes them, the server computes them.
const optionalMetrics = (allowNull: boolean): Record<string, Joi.Schema> =>
  Object.fromEntries(
    INPUT_METRICS.filter((spec) => spec.key !== 'weightKg').map((spec) => {
      const field = metricField(spec);
      return [spec.key, allowNull ? field.allow(null) : field];
    }),
  );

const createMeasurementSchema = Joi.object({
  date: dayField.required().messages({ 'any.required': 'Escribe la fecha del registro.' }),
  weightKg: metricField(INPUT_METRICS[0]!).required().messages({ 'any.required': 'Escribe el peso (kg).' }),
  ...optionalMetrics(false),
  custom: customValues,
  notes: notesField.allow(''),
});

const updateMeasurementSchema = Joi.object({
  date: dayField,
  weightKg: metricField(INPUT_METRICS[0]!),
  ...optionalMetrics(true),
  custom: customValues.allow(null),
  notes: notesField.allow('', null),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

// page and limit stay strings on purpose: parseListQuery only reads strings.
const listMeasurementsQuerySchema = Joi.object({
  page: Joi.string().pattern(/^\d{1,6}$/),
  limit: Joi.string().pattern(/^\d{1,3}$/),
  from: rangeDayField,
  to: rangeDayField,
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

const SERIES_METRIC = new RegExp(`^(${BUILTIN_METRIC_KEYS.join('|')}|custom:[a-f0-9]{24})$`, 'i');

const seriesQuerySchema = Joi.object({
  metric: Joi.string()
    .pattern(SERIES_METRIC)
    .required()
    .messages({ '*': 'Elige la métrica que quieres ver.' }),
  from: rangeDayField,
  to: rangeDayField,
});

const compareQuerySchema = Joi.object({
  from: rangeDayField.required().messages({ 'any.required': 'Elige las dos fechas que quieres comparar.' }),
  to: rangeDayField.required().messages({ 'any.required': 'Elige las dos fechas que quieres comparar.' }),
});

// Same filters as the patient list; no page, limit or sort (the export is one file, capped).
const exportPatientsQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow(''),
  status: Joi.string().valid(...PATIENT_STATUSES),
  tagId: Joi.string().hex().length(24),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export {
  compareQuerySchema,
  createMeasurementSchema,
  exportPatientsQuerySchema,
  listMeasurementsQuerySchema,
  seriesQuerySchema,
  updateMeasurementSchema,
};
