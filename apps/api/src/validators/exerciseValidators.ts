import Joi from 'joi';
import { EXERCISE_MEASURES, EXERCISE_NAME_MAX, LIBRARY_SEARCH_MAX } from '../config/library';

const HEX_ID_PATTERN = /^[a-f0-9]{24}$/i;

const name = Joi.string()
  .trim()
  .min(1)
  .max(EXERCISE_NAME_MAX)
  .messages({
    'string.empty': 'Escribe el nombre del ejercicio.',
    'string.base': 'Escribe el nombre del ejercicio.',
    'string.max': `El nombre del ejercicio es demasiado largo (máximo ${EXERCISE_NAME_MAX} caracteres).`,
  });

const idField = (invalid: string) => Joi.string().pattern(HEX_ID_PATTERN).messages({ 'string.pattern.base': invalid, 'string.base': invalid, 'string.empty': invalid });
const categoryId = idField('Elige una categoría.');
const equipmentId = idField('Elige el equipo.');

const measure = Joi.string()
  .valid(...EXERCISE_MEASURES)
  .messages({ '*': 'Elige cómo se mide el ejercicio.' });

const createExerciseSchema = Joi.object({
  name: name.required().messages({ 'any.required': 'Escribe el nombre del ejercicio.' }),
  measure: measure.default('reps_weight'),
  categoryId: categoryId.required().messages({ 'any.required': 'Elige una categoría.' }),
  equipmentId: equipmentId.required().messages({ 'any.required': 'Elige el equipo.' }),
});

const updateExerciseSchema = Joi.object({
  name,
  measure,
  categoryId,
  equipmentId,
  active: Joi.boolean().messages({ 'boolean.base': 'Indica si el ejercicio está activo o archivado.' }),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

// The service parses req.query itself and expects strings, so nothing here is converted to boolean or number.
const listExercisesQuerySchema = Joi.object({
  search: Joi.string().trim().max(LIBRARY_SEARCH_MAX).allow(''),
  categoryId: idField('Revisa los filtros de la búsqueda.'),
  equipmentId: idField('Revisa los filtros de la búsqueda.'),
  includeArchived: Joi.string().valid('true', 'false'),
  page: Joi.string().pattern(/^\d{1,6}$/),
  limit: Joi.string().pattern(/^\d+$/),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export { createExerciseSchema, listExercisesQuerySchema, updateExerciseSchema };
