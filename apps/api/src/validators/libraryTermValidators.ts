import Joi from 'joi';
import { LIBRARY_TERM_NAME_MAX } from '../config/library';

// One set of schemas for categories and equipment: same shape, same rules.
const name = Joi.string()
  .trim()
  .min(1)
  .max(LIBRARY_TERM_NAME_MAX)
  .messages({
    'string.empty': 'Escribe el nombre.',
    'string.base': 'Escribe el nombre.',
    'string.max': `El nombre es demasiado largo (máximo ${LIBRARY_TERM_NAME_MAX} caracteres).`,
  });

const createLibraryTermSchema = Joi.object({
  name: name.required().messages({ 'any.required': 'Escribe el nombre.' }),
});

const updateLibraryTermSchema = Joi.object({
  name,
  active: Joi.boolean().messages({ 'boolean.base': 'Indica si está activo o archivado.' }),
})
  .min(1)
  .messages({ 'object.min': 'No hay cambios que guardar.' });

const listLibraryTermsQuerySchema = Joi.object({
  includeArchived: Joi.boolean(),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export { createLibraryTermSchema, listLibraryTermsQuerySchema, updateLibraryTermSchema };
