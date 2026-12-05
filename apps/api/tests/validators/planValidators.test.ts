import type Joi from 'joi';
import { describe, expect, it } from 'vitest';
import { applyTemplateSchema, createPlanSchema, duplicatePlanSchema, updatePlanSchema } from '../../src/validators/planValidators';
import {
  createDietTemplateSchema,
  createRoutineTemplateSchema,
  listTemplatesQuerySchema,
  updateRoutineTemplateSchema,
} from '../../src/validators/templateValidators';

const run = (schema: Joi.ObjectSchema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const messageOf = (schema: Joi.ObjectSchema, value: unknown) => run(schema, value).error?.details.map((d) => d.message).join(' ');
const ID = 'a'.repeat(24);
const exercise = (overrides: Record<string, unknown> = {}) => ({ exerciseId: ID, sets: 3, ...overrides });
const routine = (exercises: unknown[] = [exercise()]) => ({ baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises }], overrides: [] });
const meal = (overrides: Record<string, unknown> = {}) => ({ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }], ...overrides });
const PLAN = { title: 'Plan', startDate: '2026-12-07', endDate: '2026-12-20' };

describe('createPlanSchema', () => {
  it('accepts a title, two real days and optional template ids', () => {
    expect(run(createPlanSchema, { ...PLAN, routineTemplateId: ID, dietTemplateId: ID }).error).toBeUndefined();
  });

  it('asks for the title and the dates in plain language', () => {
    expect(messageOf(createPlanSchema, {})).toBe('Escribe el título del plan. Escribe la fecha de inicio. Escribe la fecha de fin.');
    expect(messageOf(createPlanSchema, { ...PLAN, title: 'x'.repeat(81) })).toContain('máximo 80 caracteres');
  });

  it('rejects impossible calendar days and malformed template ids', () => {
    expect(messageOf(createPlanSchema, { ...PLAN, startDate: '2026-02-30' })).toBe('Escribe una fecha válida.');
    expect(messageOf(createPlanSchema, { ...PLAN, endDate: 'mañana' })).toBe('Escribe una fecha válida.');
    expect(messageOf(createPlanSchema, { ...PLAN, routineTemplateId: 'nope' })).toBe('Elige una plantilla válida.');
  });

  it('rejects markup in the title', () => {
    expect(messageOf(createPlanSchema, { ...PLAN, title: '<b>Hola</b>' })).toBe('No uses etiquetas ni código HTML en este campo.');
  });
});

describe('updatePlanSchema', () => {
  it('needs at least one field', () => {
    expect(messageOf(updatePlanSchema, {})).toBe('No hay cambios que guardar.');
  });

  it('strips the snapshots sent by the client', () => {
    const { value } = run(updatePlanSchema, { routine: routine([exercise({ nameSnapshot: 'Falso', categoryNameSnapshot: 'x', equipmentNameSnapshot: 'y' })]) });
    expect(value.routine.baseWeek[0].exercises[0]).toEqual({ exerciseId: ID, sets: 3 });
  });

  it('caps sets, exercises per session and day names', () => {
    expect(messageOf(updatePlanSchema, { routine: routine([exercise({ sets: 21 })]) })).toContain('entre 1 y 20');
    expect(messageOf(updatePlanSchema, { routine: routine(Array.from({ length: 31 }, () => exercise())) })).toBe('Una sesión puede tener hasta 30 ejercicios.');
    expect(messageOf(updatePlanSchema, { routine: { baseWeek: [{ weekday: 'xyz', exercises: [] }], overrides: [] } })).toBe('Revisa el día de la semana.');
  });

  it('accepts an override with a null session (rest day) and rejects weeks beyond 26', () => {
    const base = routine();
    expect(run(updatePlanSchema, { routine: { ...base, overrides: [{ weekNumber: 3, weekday: 'wed', session: null }] } }).error).toBeUndefined();
    expect(messageOf(updatePlanSchema, { routine: { ...base, overrides: [{ weekNumber: 27, weekday: 'wed', session: null }] } })).toBe('Revisa el número de semana de la excepción.');
  });

  it('caps meals, items and free text', () => {
    expect(messageOf(updatePlanSchema, { diet: { days: [{ weekday: 'mon', meals: Array.from({ length: 11 }, () => meal()) }] } })).toBe('Un día puede tener hasta 10 comidas.');
    expect(messageOf(updatePlanSchema, { diet: { days: [{ weekday: 'mon', meals: [meal({ items: Array.from({ length: 21 }, () => ({ foodName: 'A' })) })] }] } })).toBe('Una comida puede tener hasta 20 alimentos.');
    expect(messageOf(updatePlanSchema, { diet: { days: [], notes: 'x'.repeat(1001) } })).toContain('máximo 1000 caracteres');
    expect(messageOf(updatePlanSchema, { diet: { days: [{ weekday: 'mon', meals: [meal({ notes: '<script>x</script>' })] }] } })).toBe('No uses etiquetas ni código HTML en este campo.');
  });

  it('allows empty reps, load and notes, but not an empty food name', () => {
    expect(run(updatePlanSchema, { routine: routine([exercise({ reps: '', load: '', rest: '', notes: '' })]) }).error).toBeUndefined();
    expect(messageOf(updatePlanSchema, { diet: { days: [{ weekday: 'mon', meals: [meal({ items: [{ foodName: ' ' }] })] }] } })).toBe('Escribe el nombre del alimento.');
  });
});

describe('duplicatePlanSchema and applyTemplateSchema', () => {
  it('duplicate needs both dates, title is optional', () => {
    expect(run(duplicatePlanSchema, { startDate: '2027-01-04', endDate: '2027-01-17' }).error).toBeUndefined();
    expect(messageOf(duplicatePlanSchema, {})).toBe('Escribe la fecha de inicio. Escribe la fecha de fin.');
  });

  it('apply-template needs a kind and a template id', () => {
    expect(run(applyTemplateSchema, { kind: 'diet', templateId: ID }).error).toBeUndefined();
    expect(messageOf(applyTemplateSchema, { kind: 'otra', templateId: ID })).toBe('Elige si es una plantilla de rutina o de dieta.');
    expect(messageOf(applyTemplateSchema, { kind: 'diet' })).toBe('Elige una plantilla.');
  });
});

describe('template schemas', () => {
  it('create requires a name and defaults the content to empty', () => {
    expect(messageOf(createRoutineTemplateSchema, {})).toBe('Escribe el nombre de la plantilla.');
    expect(run(createRoutineTemplateSchema, { name: ' Fuerza ' }).value).toEqual({ name: 'Fuerza', baseWeek: [] });
    expect(run(createDietTemplateSchema, { name: 'Definición' }).value).toEqual({ name: 'Definición', days: [] });
  });

  it('update needs at least one field and keeps the name rules', () => {
    expect(messageOf(updateRoutineTemplateSchema, {})).toBe('No hay cambios que guardar.');
    expect(messageOf(updateRoutineTemplateSchema, { name: 'x'.repeat(81) })).toContain('máximo 80 caracteres');
  });

  it('list query keeps page and limit as text and rejects junk', () => {
    expect(run(listTemplatesQuerySchema, { search: 'fu', page: '2', limit: '10' }).value).toEqual({ search: 'fu', page: '2', limit: '10' });
    expect(messageOf(listTemplatesQuerySchema, { page: 'x' })).toBe('Revisa los filtros de la búsqueda.');
  });
});
