import type Joi from 'joi';
import { describe, expect, it } from 'vitest';
import { createExerciseSchema, listExercisesQuerySchema, updateExerciseSchema } from '../../src/validators/exerciseValidators';
import { createFoodSchema, listFoodsQuerySchema, updateFoodSchema } from '../../src/validators/foodValidators';
import {
  createLibraryTermSchema,
  listLibraryTermsQuerySchema,
  updateLibraryTermSchema,
} from '../../src/validators/libraryTermValidators';

const run = (schema: Joi.ObjectSchema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const messageOf = (schema: Joi.ObjectSchema, value: unknown) => run(schema, value).error?.details.map((d) => d.message).join(' ');
const ID = 'a'.repeat(24);

describe('libraryTermValidators', () => {
  it('trims the name and accepts 1 to 40 characters', () => {
    expect(run(createLibraryTermSchema, { name: '  Pecho ' }).value).toEqual({ name: 'Pecho' });
    expect(run(createLibraryTermSchema, { name: 'x'.repeat(40) }).error).toBeUndefined();
  });

  it('asks for the name when it is missing or blank, and caps it at 40', () => {
    expect(messageOf(createLibraryTermSchema, {})).toBe('Escribe el nombre.');
    expect(messageOf(createLibraryTermSchema, { name: '   ' })).toBe('Escribe el nombre.');
    expect(messageOf(createLibraryTermSchema, { name: 'x'.repeat(41) })).toBe('El nombre es demasiado largo (máximo 40 caracteres).');
  });

  it('update needs at least one field and checks active', () => {
    expect(messageOf(updateLibraryTermSchema, {})).toBe('No hay cambios que guardar.');
    expect(messageOf(updateLibraryTermSchema, { active: 'quizá' })).toBe('Indica si está activo o archivado.');
    expect(run(updateLibraryTermSchema, { active: false }).error).toBeUndefined();
  });

  it('list query converts includeArchived and rejects garbage', () => {
    expect(run(listLibraryTermsQuerySchema, { includeArchived: 'true' }).value).toEqual({ includeArchived: true });
    expect(messageOf(listLibraryTermsQuerySchema, { includeArchived: 'tal vez' })).toBe('Revisa los filtros de la búsqueda.');
  });
});

describe('exerciseValidators', () => {
  const valid = { name: 'Press de banca', categoryId: ID, equipmentId: ID };

  it('accepts a valid exercise and trims the name', () => {
    expect(run(createExerciseSchema, { ...valid, name: ' Press ' }).value).toMatchObject({ name: 'Press' });
  });

  it('measures by reps and weight unless told otherwise, and only knows reps_weight and time', () => {
    expect(run(createExerciseSchema, valid).value).toMatchObject({ measure: 'reps_weight' });
    expect(run(createExerciseSchema, { ...valid, measure: 'time' }).value).toMatchObject({ measure: 'time' });
    expect(messageOf(createExerciseSchema, { ...valid, measure: 'distance' })).toBe('Elige cómo se mide el ejercicio.');
    expect(run(updateExerciseSchema, { measure: 'time' }).value).toEqual({ measure: 'time' });
    expect(messageOf(updateExerciseSchema, { measure: 'x' })).toBe('Elige cómo se mide el ejercicio.');
    // An update without measure must not reset it to the default.
    expect(run(updateExerciseSchema, { active: true }).value).toEqual({ active: true });
  });

  it('explains each missing or invalid field', () => {
    expect(messageOf(createExerciseSchema, { categoryId: ID, equipmentId: ID })).toBe('Escribe el nombre del ejercicio.');
    expect(messageOf(createExerciseSchema, { ...valid, categoryId: undefined })).toBe('Elige una categoría.');
    expect(messageOf(createExerciseSchema, { ...valid, equipmentId: 'xyz' })).toBe('Elige el equipo.');
    expect(messageOf(createExerciseSchema, { ...valid, name: 'x'.repeat(81) })).toBe(
      'El nombre del ejercicio es demasiado largo (máximo 80 caracteres).',
    );
  });

  it('update needs one field; unknown ones are dropped', () => {
    expect(messageOf(updateExerciseSchema, {})).toBe('No hay cambios que guardar.');
    expect(run(updateExerciseSchema, { active: false, image: 'x' }).value).toEqual({ active: false });
  });

  it('list query keeps values as strings and caps search at 80', () => {
    const { value, error } = run(listExercisesQuerySchema, { includeArchived: 'true', page: '2', categoryId: ID, search: ' press ' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ includeArchived: 'true', page: '2', categoryId: ID, search: 'press' });
    expect(messageOf(listExercisesQuerySchema, { search: 'x'.repeat(81) })).toBe('Revisa los filtros de la búsqueda.');
    expect(messageOf(listExercisesQuerySchema, { categoryId: 'no-es-id' })).toBe('Revisa los filtros de la búsqueda.');
  });
});

describe('foodValidators', () => {
  it('accepts a name with an optional portion, empty included, up to 60 characters', () => {
    expect(run(createFoodSchema, { name: 'Aguacate' }).error).toBeUndefined();
    expect(run(createFoodSchema, { name: 'Aguacate', defaultPortion: '' }).error).toBeUndefined();
    expect(run(createFoodSchema, { name: 'Aguacate', defaultPortion: 'x'.repeat(60) }).error).toBeUndefined();
  });

  it('explains name and portion problems in plain language', () => {
    expect(messageOf(createFoodSchema, {})).toBe('Escribe el nombre del alimento.');
    expect(messageOf(createFoodSchema, { name: 'x'.repeat(81) })).toBe('El nombre del alimento es demasiado largo (máximo 80 caracteres).');
    expect(messageOf(createFoodSchema, { name: 'a', defaultPortion: 'x'.repeat(61) })).toBe('La porción es demasiado larga (máximo 60 caracteres).');
  });

  it('update needs at least one field', () => {
    expect(messageOf(updateFoodSchema, {})).toBe('No hay cambios que guardar.');
    expect(run(updateFoodSchema, { defaultPortion: '' }).error).toBeUndefined();
  });

  it('list query keeps strings and rejects a limit above 50', () => {
    expect(run(listFoodsQuerySchema, { search: 'ar', limit: '10', page: '1' }).value).toEqual({ search: 'ar', limit: '10', page: '1' });
    expect(run(listFoodsQuerySchema, { limit: '50' }).error).toBeUndefined();
    expect(messageOf(listFoodsQuerySchema, { limit: '51' })).toBe('Revisa los filtros de la búsqueda.');
    expect(messageOf(listFoodsQuerySchema, { limit: 'diez' })).toBe('Revisa los filtros de la búsqueda.');
  });
});
