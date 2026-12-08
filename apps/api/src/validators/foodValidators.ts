import Joi from 'joi';
import { FOOD_LIST_MAX, FOOD_NAME_MAX, FOOD_PORTION_MAX, LIBRARY_SEARCH_MAX } from '../config/library';

const name = Joi.string()
  .trim()
  .min(1)
  .max(FOOD_NAME_MAX)
  .messages({
    'string.empty': 'Escribe el nombre del alimento.',
    'string.base': 'Escribe el nombre del alimento.',
    'string.max': `El nombre del alimento es demasiado largo (máximo ${FOOD_NAME_MAX} caracteres).`,
  });

const defaultPortion = Joi.string()
  .trim()
  .max(FOOD_PORTION_MAX)
  .allow('')
  .messages({
    'string.base': 'Revisa la porción.',
    'string.max': `La porción es demasiado larga (máximo ${FOOD_PORTION_MAX} caracteres).`,
  });

const createFoodSchema = Joi.object({
  name: name.required().messages({ 'any.required': 'Escribe el nombre del alimento.' }),
  defaultPortion,
});

const updateFoodSchema = Joi.object({ name, defaultPortion })
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const listFoodsQuerySchema = Joi.object({
  search: Joi.string().trim().max(LIBRARY_SEARCH_MAX).allow(''),
  // The service parses req.query itself and expects strings, so page and limit stay text.
  page: Joi.string().pattern(/^\d{1,6}$/),
  limit: Joi.string()
    .pattern(/^\d+$/)
    .custom((value: string, helpers) => (Number(value) > FOOD_LIST_MAX ? helpers.error('limit.max') : value)),
}).messages({ '*': 'Revisa los filtros de la búsqueda.', 'limit.max': 'Revisa los filtros de la búsqueda.' });

export { createFoodSchema, listFoodsQuerySchema, updateFoodSchema };
