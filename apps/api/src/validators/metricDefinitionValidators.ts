import Joi from 'joi';
import { METRIC_LABEL_MAX, METRIC_UNIT_MAX } from '../config/tracking';

const label = Joi.string()
  .trim()
  .min(1)
  .max(METRIC_LABEL_MAX)
  .messages({
    'string.empty': 'Escribe el nombre de la métrica.',
    'string.base': 'Escribe el nombre de la métrica.',
    'string.max': `El nombre de la métrica es demasiado largo (máximo ${METRIC_LABEL_MAX} caracteres).`,
  });

const unit = Joi.string()
  .trim()
  .min(1)
  .max(METRIC_UNIT_MAX)
  .messages({
    'string.empty': 'Escribe la unidad de la métrica, por ejemplo mm.',
    'string.base': 'Escribe la unidad de la métrica, por ejemplo mm.',
    'string.max': `La unidad es demasiado larga (máximo ${METRIC_UNIT_MAX} caracteres).`,
  });

const createMetricDefinitionSchema = Joi.object({
  label: label.required().messages({ 'any.required': 'Escribe el nombre de la métrica.' }),
  unit: unit.required().messages({ 'any.required': 'Escribe la unidad de la métrica, por ejemplo mm.' }),
});

// The unit is immutable: stripUnknown drops it if a client sends it.
const updateMetricDefinitionSchema = Joi.object({
  label,
  active: Joi.boolean().messages({ 'boolean.base': 'Indica si la métrica está activa o archivada.' }),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const listMetricDefinitionsQuerySchema = Joi.object({
  includeArchived: Joi.boolean(),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export { createMetricDefinitionSchema, listMetricDefinitionsQuerySchema, updateMetricDefinitionSchema };
