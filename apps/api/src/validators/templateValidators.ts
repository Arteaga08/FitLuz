import Joi from 'joi';
import { TEMPLATE_NAME_MAX } from '../config/plans';
import { LIBRARY_SEARCH_MAX } from '../config/library';
import { baseWeek, dietDays, dietNotes, text } from './planShapeValidators';

const name = text(TEMPLATE_NAME_MAX, 'el nombre de la plantilla', { required: true });

const createRoutineTemplateSchema = Joi.object({ name, baseWeek: baseWeek.default([]) });

const updateRoutineTemplateSchema = Joi.object({ name: name.optional(), baseWeek })
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const createDietTemplateSchema = Joi.object({ name, days: dietDays.default([]), notes: dietNotes });

const updateDietTemplateSchema = Joi.object({ name: name.optional(), days: dietDays, notes: dietNotes })
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

// The service parses req.query itself and expects strings, so page and limit stay text.
const listTemplatesQuerySchema = Joi.object({
  search: Joi.string().trim().max(LIBRARY_SEARCH_MAX).allow(''),
  page: Joi.string().pattern(/^\d{1,6}$/),
  limit: Joi.string().pattern(/^\d{1,3}$/),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export {
  createDietTemplateSchema,
  createRoutineTemplateSchema,
  listTemplatesQuerySchema,
  updateDietTemplateSchema,
  updateRoutineTemplateSchema,
};
