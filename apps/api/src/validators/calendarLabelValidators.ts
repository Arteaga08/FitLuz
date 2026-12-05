import Joi from 'joi';
import { LABEL_NAME_MAX } from '../config/calendar';
import { HEX_COLOR_PATTERN } from '../config/patients';

const name = Joi.string()
  .trim()
  .min(1)
  .max(LABEL_NAME_MAX)
  .messages({
    'string.empty': 'Escribe el nombre de la etiqueta.',
    'string.base': 'Escribe el nombre de la etiqueta.',
    'string.max': `El nombre es demasiado largo (máximo ${LABEL_NAME_MAX} caracteres).`,
  });

const color = Joi.string()
  .pattern(HEX_COLOR_PATTERN)
  .messages({ '*': 'Elige un color válido.' });

const createCalendarLabelSchema = Joi.object({
  name: name.required().messages({ 'any.required': 'Escribe el nombre de la etiqueta.' }),
  color,
});

const updateCalendarLabelSchema = Joi.object({
  name,
  color,
  active: Joi.boolean().messages({ 'boolean.base': 'Indica si está activa o archivada.' }),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const listCalendarLabelsQuerySchema = Joi.object({
  includeArchived: Joi.boolean(),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export { createCalendarLabelSchema, listCalendarLabelsQuerySchema, updateCalendarLabelSchema };
