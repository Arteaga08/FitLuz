import Joi from 'joi';
import {
  WORKOUT_COMMENT_MAX,
  WORKOUT_ENTRY_ID_PATTERN,
  WORKOUT_MAX_COMMENTS,
  WORKOUT_MAX_DURATION_SECONDS,
  WORKOUT_MAX_EXERCISES,
  WORKOUT_MAX_REPS,
  WORKOUT_MAX_RIR,
  WORKOUT_MAX_SETS,
  WORKOUT_MAX_WEIGHT_KG,
  WORKOUT_NOTE_MAX,
} from '../config/workoutLog';
import { noMarkup } from './plainText';

const HEX_ID_PATTERN = /^[a-f0-9]{24}$/i;
const BAD_DATA = 'Revisa los datos del entrenamiento.';
const BAD_DAY = 'Esa fecha no es válida.';

const day = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .messages({ '*': BAD_DAY });
const note = noMarkup(Joi.string().trim().max(WORKOUT_NOTE_MAX).allow('')).messages({
  'string.max': `La nota puede tener máximo ${WORKOUT_NOTE_MAX} caracteres.`,
});
const version = Joi.number().integer().min(0).messages({ '*': BAD_DATA });

const entryId = Joi.string().pattern(WORKOUT_ENTRY_ID_PATTERN).messages({ '*': BAD_DATA });

const set = Joi.object({
  id: entryId,
  reps: Joi.number().integer().min(0).max(WORKOUT_MAX_REPS).messages({ '*': 'Revisa las repeticiones.' }),
  weightKg: Joi.number().min(0).max(WORKOUT_MAX_WEIGHT_KG).precision(2).messages({ '*': 'Revisa el peso.' }),
  durationSeconds: Joi.number()
    .integer()
    .min(0)
    .max(WORKOUT_MAX_DURATION_SECONDS)
    .messages({ '*': 'Revisa el tiempo.' }),
  rir: Joi.number().integer().min(0).max(WORKOUT_MAX_RIR).messages({ '*': `El RER va de 0 a ${WORKOUT_MAX_RIR}.` }),
  // The tick. The server alone decides type, extra and the time of the tick: stripUnknown drops what is sent for them.
  done: Joi.boolean().strict().default(false).messages({ '*': BAD_DATA }),
  note,
});

const saveWorkoutLogSchema = Joi.object({
  version: version.default(0),
  exercises: Joi.array()
    .items(
      Joi.object({
        id: entryId,
        exerciseId: Joi.string().pattern(HEX_ID_PATTERN).lowercase().required().messages({ '*': BAD_DATA }),
        note,
        sets: Joi.array().items(set).max(WORKOUT_MAX_SETS).required(),
      }),
    )
    .min(1)
    .max(WORKOUT_MAX_EXERCISES)
    .required()
    .messages({ 'any.required': BAD_DATA, 'array.min': BAD_DATA, 'array.max': BAD_DATA }),
});

const commentWorkoutLogSchema = Joi.object({
  version: version.required(),
  comments: Joi.array()
    .items(
      Joi.object({
        exerciseIndex: Joi.number().integer().min(0).required(),
        setIndex: Joi.number().integer().min(0).allow(null).default(null),
        coachComment: noMarkup(Joi.string().trim().max(WORKOUT_COMMENT_MAX).allow(''))
          .required()
          .messages({ 'string.max': `El comentario puede tener máximo ${WORKOUT_COMMENT_MAX} caracteres.` }),
      }),
    )
    .min(1)
    .max(WORKOUT_MAX_COMMENTS)
    .required()
    .messages({ 'any.required': BAD_DATA, 'array.min': BAD_DATA, 'array.max': BAD_DATA }),
});

const workoutRangeQuerySchema = Joi.object({ from: day, to: day });

// The session a log belongs to: the plan day whose routine was done.
const workoutSessionQuerySchema = Joi.object({ session: day.required() });

export { BAD_DATA, commentWorkoutLogSchema, day, entryId, note, saveWorkoutLogSchema, set, version, workoutRangeQuerySchema, workoutSessionQuerySchema };
