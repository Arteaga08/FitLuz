import Joi from 'joi';
import {
  CLINICAL_FIELD_LIMITS,
  E164_PATTERN,
  MAX_TAGS_PER_PATIENT,
  PATIENT_SEXES,
  PATIENT_STATUSES,
} from '../config/patients';
import { emailSchema } from './authValidators';
import { noMarkup } from './plainText';

const required = (schema: Joi.Schema, isRequired: boolean, message: string): Joi.Schema =>
  isRequired ? schema.required().messages({ 'any.required': message }) : schema.optional();

const nameField = (label: string) =>
  Joi.string()
    .trim()
    .min(1)
    .max(80)
    .messages({
      'string.empty': `Escribe ${label}.`,
      'string.base': `Escribe ${label}.`,
      'string.max': `${label} es demasiado largo (máximo 80 caracteres).`,
    });

const phoneField = Joi.string()
  .replace(/[\s\-()]/g, '')
  .pattern(E164_PATTERN)
  .messages({
    'string.empty': 'Escribe el teléfono con lada, por ejemplo +52 55 1234 5678.',
    'string.base': 'Escribe el teléfono con lada, por ejemplo +52 55 1234 5678.',
    'string.pattern.base': 'Escribe el teléfono con lada, por ejemplo +52 55 1234 5678.',
  });

const clinicalField = (max: number) =>
  noMarkup(Joi.string().trim().max(max).allow('', null))
    .messages({ 'string.max': `Escribe máximo ${max} caracteres en este campo.`, 'string.base': 'Revisa este campo.' });

const tagIdsField = Joi.array()
  .items(Joi.string().hex().length(24).messages({ '*': 'Alguna etiqueta no es válida.' }))
  .max(MAX_TAGS_PER_PATIENT)
  .messages({ 'array.max': `Puedes asignar hasta ${MAX_TAGS_PER_PATIENT} etiquetas.`, 'array.base': 'Alguna etiqueta no es válida.' });

// status and consent are deliberately absent: stripUnknown removes them, they have their own endpoints.
const patientFields = (isRequired: boolean) => ({
  firstName: required(nameField('el nombre'), isRequired, 'Escribe el nombre.'),
  lastName: required(nameField('los apellidos'), isRequired, 'Escribe los apellidos.'),
  phone: required(phoneField, isRequired, 'Escribe el teléfono con lada, por ejemplo +52 55 1234 5678.'),
  email: emailSchema.optional().allow('', null),
  birthDate: required(
    Joi.date().iso().min('1900-01-01').max('now').messages({
      'date.base': 'Escribe una fecha de nacimiento válida.',
      'date.format': 'Escribe una fecha de nacimiento válida.',
      'date.max': 'La fecha de nacimiento no puede ser futura.',
      'date.min': 'Escribe una fecha de nacimiento válida.',
    }),
    isRequired,
    'Escribe la fecha de nacimiento.',
  ),
  sex: required(
    Joi.string().valid(...PATIENT_SEXES).messages({ 'any.only': 'Elige una opción de sexo.', 'string.base': 'Elige una opción de sexo.' }),
    isRequired,
    'Elige una opción de sexo.',
  ),
  heightCm: required(
    Joi.number().min(50).max(250).messages({ 'number.base': 'Escribe la estatura en centímetros.', 'number.min': 'Revisa la estatura (en centímetros).', 'number.max': 'Revisa la estatura (en centímetros).' }),
    isRequired,
    'Escribe la estatura en centímetros.',
  ),
  goal: Joi.string().trim().max(300).allow('').messages({ 'string.max': 'El objetivo es demasiado largo (máximo 300 caracteres).' }),
  tagIds: tagIdsField,
  injuries: clinicalField(CLINICAL_FIELD_LIMITS.injuries),
  allergies: clinicalField(CLINICAL_FIELD_LIMITS.allergies),
  conditions: clinicalField(CLINICAL_FIELD_LIMITS.conditions),
  notes: clinicalField(CLINICAL_FIELD_LIMITS.notes),
});

const createPatientSchema = Joi.object(patientFields(true));
const updatePatientSchema = Joi.object(patientFields(false)).min(1).messages({ 'object.min': 'No hay cambios que guardar.' });

const statusSchema = Joi.object({
  status: Joi.string()
    .valid(...PATIENT_STATUSES)
    .required()
    .messages({ 'any.only': 'Elige activo o inactivo.', 'any.required': 'Elige activo o inactivo.' }),
});

// page and limit stay strings on purpose: parseListQuery only reads strings.
const listPatientsQuerySchema = Joi.object({
  page: Joi.string().pattern(/^\d{1,6}$/),
  limit: Joi.string().pattern(/^\d{1,3}$/),
  sort: Joi.string().valid('lastName', '-lastName', 'createdAt', '-createdAt'),
  search: Joi.string().trim().max(100).allow(''),
  status: Joi.string().valid(...PATIENT_STATUSES),
  tagId: Joi.string().hex().length(24),
}).messages({ '*': 'Revisa los filtros de la búsqueda.' });

export { createPatientSchema, listPatientsQuerySchema, statusSchema, updatePatientSchema };
