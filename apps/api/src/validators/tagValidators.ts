import Joi from 'joi';
import { HEX_COLOR_PATTERN } from '../config/patients';

const name = Joi.string()
  .trim()
  .min(1)
  .max(40)
  .messages({
    'string.empty': 'Escribe el nombre de la etiqueta.',
    'string.max': 'El nombre de la etiqueta es demasiado largo (máximo 40 caracteres).',
    'string.base': 'Escribe el nombre de la etiqueta.',
  });
const color = Joi.string().pattern(HEX_COLOR_PATTERN).messages({ 'string.pattern.base': 'El color debe verse así: #1A2B3C.' });

const createTagSchema = Joi.object({
  name: name.required().messages({ 'any.required': 'Escribe el nombre de la etiqueta.' }),
  color,
});
const updateTagSchema = Joi.object({ name, color }).min(1).messages({ 'object.min': 'No hay cambios que guardar.' });

export { createTagSchema, updateTagSchema };
