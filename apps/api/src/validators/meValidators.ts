import Joi from 'joi';
import { MAX_EXERCISES_PER_SESSION, SET_TYPES, WEEKDAYS } from '../config/plans';
import { OWNER_ROUTINE_NAME_MAX } from '../config/ownerNotebook';
import { WORKOUT_MAX_EXERCISES, WORKOUT_MAX_SETS } from '../config/workoutLog';
import { exerciseSchema, text, weekday } from './planShapeValidators';
import { BAD_DATA, entryId, note, set } from './workoutLogValidators';

const NO_CHANGES_MESSAGE = 'No hay cambios que guardar.';

const name = text(OWNER_ROUTINE_NAME_MAX, 'el nombre de la rutina', { required: true });

// Several routines can share a day, but one routine lists each day once.
const weekdays = Joi.array()
  .items(weekday)
  .unique()
  .max(WEEKDAYS.length)
  .messages({
    'array.unique': 'Cada día de la semana se puede elegir una sola vez.',
    'array.max': 'La semana tiene máximo 7 días.',
    'array.base': 'Revisa los días de la rutina.',
  });

const exercises = Joi.array()
  .items(exerciseSchema)
  .max(MAX_EXERCISES_PER_SESSION)
  .messages({
    'array.max': `Una sesión puede tener hasta ${MAX_EXERCISES_PER_SESSION} ejercicios.`,
    'array.base': 'Revisa los ejercicios de la rutina.',
  });

// The three name snapshots are stripped and copied from the library by the server.
const createOwnerRoutineSchema = Joi.object({ name, weekdays: weekdays.default([]), exercises: exercises.default([]) });

const updateOwnerRoutineSchema = Joi.object({ name: name.optional(), weekdays, exercises })
  .min(1)
  .messages({ 'object.min': NO_CHANGES_MESSAGE });

// One logged set of the owner: the same as a patient's plus the type, which she picks when she adds a set. extra and
// the time of the tick stay with the server (stripUnknown drops what is sent for them).
const ownerSet = set.keys({
  type: Joi.string()
    .valid(...SET_TYPES)
    .messages({ '*': 'Revisa el tipo de serie.' }),
});

// The routine and the day come from the URL.
const saveOwnerWorkoutLogSchema = Joi.object({
  version: Joi.number().integer().min(0).default(0).messages({ '*': BAD_DATA }),
  exercises: Joi.array()
    .items(
      Joi.object({
        id: entryId,
        exerciseId: Joi.string()
          .pattern(/^[a-f0-9]{24}$/i)
          .lowercase()
          .required()
          .messages({ '*': BAD_DATA }),
        note,
        sets: Joi.array().items(ownerSet).max(WORKOUT_MAX_SETS).required(),
      }),
    )
    .min(1)
    .max(WORKOUT_MAX_EXERCISES)
    .required()
    .messages({ 'any.required': BAD_DATA, 'array.min': BAD_DATA, 'array.max': BAD_DATA }),
});

export { createOwnerRoutineSchema, saveOwnerWorkoutLogSchema, updateOwnerRoutineSchema };
