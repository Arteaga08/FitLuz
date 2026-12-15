import Joi from 'joi';
import {
  DIET_NOTES_MAX,
  DURATION_SECONDS_MAX,
  EXERCISE_NOTES_MAX,
  FOOD_NAME_MAX,
  FOOD_PORTION_MAX,
  LOAD_MAX,
  MAX_EXERCISES_PER_SESSION,
  MAX_ITEMS_PER_MEAL,
  MAX_MEALS_PER_DAY,
  MEAL_DISH_MAX,
  MEAL_NAME_MAX,
  MEAL_NOTES_MAX,
  PLAN_MAX_WEEKS,
  REPS_MAX,
  REST_SECONDS_MAX,
  SESSION_TITLE_MAX,
  SETS_MAX,
  SET_TYPES,
  WEEKDAYS,
} from '../config/plans';
import { noMarkup } from './plainText';

const HEX_ID_PATTERN = /^[a-f0-9]{24}$/i;
const MAX_DAYS_PER_WEEK = WEEKDAYS.length;

// Free text: trimmed, capped and without markup. Empty is allowed unless `required` is asked for.
const text = (max: number, label: string, { required = false }: { required?: boolean } = {}): Joi.StringSchema => {
  const schema = noMarkup(Joi.string().trim().max(max)).messages({
    'string.base': `Revisa ${label}.`,
    'string.empty': `Escribe ${label}.`,
    'string.max': `${label.charAt(0).toUpperCase()}${label.slice(1)} es demasiado largo (máximo ${max} caracteres).`,
  });
  return required ? schema.min(1).required().messages({ 'any.required': `Escribe ${label}.` }) : schema.allow('');
};

const weekday = Joi.string()
  .valid(...WEEKDAYS)
  .messages({ '*': 'Revisa el día de la semana.' });

const setSchema = Joi.object({
  type: Joi.string()
    .valid(...SET_TYPES)
    .default('working')
    .messages({ '*': 'Revisa el tipo de serie.' }),
  reps: text(REPS_MAX, 'las repeticiones'),
  load: text(LOAD_MAX, 'la carga'),
  durationSeconds: Joi.number()
    .integer()
    .min(0)
    .max(DURATION_SECONDS_MAX)
    .allow(null)
    .default(null)
    .messages({ '*': 'El tiempo debe estar entre 0 segundos y 2 horas.' }),
}).messages({ 'object.base': 'Revisa las series.' });

const NO_SETS_MESSAGE = 'Agrega al menos una serie.';

// Only the editable fields: the three name snapshots are stripped and rebuilt by the server.
const exerciseSchema = Joi.object({
  exerciseId: Joi.string()
    .pattern(HEX_ID_PATTERN)
    .required()
    .messages({ '*': 'Elige un ejercicio de la biblioteca.' }),
  series: Joi.array()
    .items(setSchema)
    .min(1)
    .max(SETS_MAX)
    .required()
    .messages({
      'any.required': NO_SETS_MESSAGE,
      'array.min': NO_SETS_MESSAGE,
      'array.max': `Un ejercicio puede tener hasta ${SETS_MAX} series.`,
      'array.base': 'Revisa las series.',
    }),
  rest: Joi.number()
    .integer()
    .min(0)
    .max(REST_SECONDS_MAX)
    .allow(null)
    .default(null)
    .messages({ '*': `El descanso debe ser un número de segundos entre 0 y ${REST_SECONDS_MAX}.` }),
  notes: text(EXERCISE_NOTES_MAX, 'la nota del ejercicio'),
});

const sessionFields = {
  title: text(SESSION_TITLE_MAX, 'el título de la sesión'),
  exercises: Joi.array()
    .items(exerciseSchema)
    .max(MAX_EXERCISES_PER_SESSION)
    .required()
    .messages({
      'array.max': `Una sesión puede tener hasta ${MAX_EXERCISES_PER_SESSION} ejercicios.`,
      'array.base': 'Revisa los ejercicios de la sesión.',
      'any.required': 'Revisa los ejercicios de la sesión.',
    }),
};

const sessionSchema = Joi.object(sessionFields);

const baseWeekDaySchema = Joi.object({ weekday: weekday.required(), ...sessionFields });

const baseWeek = Joi.array()
  .items(baseWeekDaySchema)
  .max(MAX_DAYS_PER_WEEK)
  .messages({ 'array.max': 'La semana tiene máximo 7 días.', 'array.base': 'Revisa la semana base.' });

const overrideSchema = Joi.object({
  weekNumber: Joi.number()
    .integer()
    .min(1)
    .max(PLAN_MAX_WEEKS)
    .required()
    .messages({ '*': 'Revisa el número de semana de la excepción.' }),
  weekday: weekday.required(),
  // null = rest day for that date.
  session: sessionSchema.allow(null).required().messages({ '*': 'Revisa la sesión de la excepción.' }),
});

const routineSchema = Joi.object({
  baseWeek: baseWeek.required().messages({ 'any.required': 'Revisa la semana base.' }),
  overrides: Joi.array()
    .items(overrideSchema)
    .max(PLAN_MAX_WEEKS * MAX_DAYS_PER_WEEK)
    .required()
    .messages({ 'array.max': 'Hay demasiadas excepciones.', 'array.base': 'Revisa las excepciones.', 'any.required': 'Revisa las excepciones.' }),
});

const itemSchema = Joi.object({
  foodName: text(FOOD_NAME_MAX, 'el nombre del alimento', { required: true }),
  portion: text(FOOD_PORTION_MAX, 'la porción'),
});

const mealSchema = Joi.object({
  name: text(MEAL_NAME_MAX, 'el nombre de la comida', { required: true }),
  dish: text(MEAL_DISH_MAX, 'el platillo'),
  items: Joi.array()
    .items(itemSchema)
    .max(MAX_ITEMS_PER_MEAL)
    .required()
    .messages({ 'array.max': `Una comida puede tener hasta ${MAX_ITEMS_PER_MEAL} alimentos.`, 'array.base': 'Revisa los alimentos.', 'any.required': 'Revisa los alimentos.' }),
  notes: text(MEAL_NOTES_MAX, 'la nota de la comida'),
});

const dietDays = Joi.array()
  .items(
    Joi.object({
      weekday: weekday.required(),
      meals: Joi.array()
        .items(mealSchema)
        .max(MAX_MEALS_PER_DAY)
        .required()
        .messages({ 'array.max': `Un día puede tener hasta ${MAX_MEALS_PER_DAY} comidas.`, 'array.base': 'Revisa las comidas.', 'any.required': 'Revisa las comidas.' }),
    }),
  )
  .max(MAX_DAYS_PER_WEEK)
  .messages({ 'array.max': 'La dieta tiene máximo 7 días.', 'array.base': 'Revisa los días de la dieta.' });

const dietNotes = text(DIET_NOTES_MAX, 'la nota de la dieta');

const dietSchema = Joi.object({
  days: dietDays.required().messages({ 'any.required': 'Revisa los días de la dieta.' }),
  notes: dietNotes,
});

export { baseWeek, dietDays, dietNotes, dietSchema, exerciseSchema, routineSchema, text, weekday };
