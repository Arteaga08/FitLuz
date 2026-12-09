import type Joi from 'joi';
import { describe, expect, it } from 'vitest';
import {
  createOwnerRoutineSchema,
  saveOwnerWorkoutLogSchema,
  updateOwnerRoutineSchema,
} from '../../src/validators/meValidators';

const run = (schema: Joi.ObjectSchema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const messageOf = (schema: Joi.ObjectSchema, value: unknown) => run(schema, value).error?.details.map((d) => d.message).join(' ');
const ID = 'a'.repeat(24);

const exercise = (overrides: Record<string, unknown> = {}) => ({ exerciseId: ID, series: [{ type: 'working', reps: '8-12', load: '40' }], rest: 90, ...overrides });
const routine = (overrides: Record<string, unknown> = {}) => ({ name: 'Pierna', weekdays: ['mon', 'thu'], exercises: [exercise()], ...overrides });

describe('createOwnerRoutineSchema', () => {
  it('accepts a complete routine', () => {
    expect(run(createOwnerRoutineSchema, routine()).error).toBeUndefined();
  });

  it('accepts a routine with no days and no exercises yet', () => {
    expect(run(createOwnerRoutineSchema, { name: 'Brazo' }).error).toBeUndefined();
  });

  it('asks for a name', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ name: '' }))).toBe('Escribe el nombre de la rutina.');
    expect(messageOf(createOwnerRoutineSchema, { weekdays: [], exercises: [] })).toBe('Escribe el nombre de la rutina.');
  });

  it('rejects a name longer than 60 characters', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ name: 'x'.repeat(61) }))).toContain('demasiado largo');
  });

  it('rejects markup in the name', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ name: '<b>Pierna</b>' }))).toBe('No uses etiquetas ni código HTML en este campo.');
  });

  it('rejects a repeated weekday', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ weekdays: ['mon', 'mon'] }))).toBe('Cada día de la semana se puede elegir una sola vez.');
  });

  it('rejects an unknown weekday', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ weekdays: ['funday'] }))).toBe('Revisa el día de la semana.');
  });

  it('accepts all seven days', () => {
    const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    expect(run(createOwnerRoutineSchema, routine({ weekdays })).error).toBeUndefined();
  });

  it('rejects 31 exercises', () => {
    const exercises = Array.from({ length: 31 }, () => exercise());
    expect(messageOf(createOwnerRoutineSchema, routine({ exercises }))).toBe('Una sesión puede tener hasta 30 ejercicios.');
  });

  it('rejects an exercise without series', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ exercises: [exercise({ series: [] })] }))).toBe('Agrega al menos una serie.');
  });

  it('rejects a set of an unknown type', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ exercises: [exercise({ series: [{ type: 'super' }] })] }))).toBe('Revisa el tipo de serie.');
  });

  it('rejects a rest out of range', () => {
    expect(messageOf(createOwnerRoutineSchema, routine({ exercises: [exercise({ rest: 601 })] }))).toBe(
      'El descanso debe ser un número de segundos entre 0 y 600.',
    );
  });

  it('ignores the names the client sends: the server copies them from the library', () => {
    const sent = routine({ exercises: [exercise({ nameSnapshot: 'Inventado', categoryNameSnapshot: 'X', equipmentNameSnapshot: 'Y' })] });
    const first = (run(createOwnerRoutineSchema, sent).value as { exercises: Record<string, unknown>[] }).exercises[0]!;
    expect(Object.keys(first).sort()).toEqual(['exerciseId', 'rest', 'series']);
  });

  it('ignores a userId sent in the body', () => {
    expect(run(createOwnerRoutineSchema, routine({ userId: 'x' })).value).not.toHaveProperty('userId');
  });
});

describe('updateOwnerRoutineSchema', () => {
  it('accepts a partial change', () => {
    expect(run(updateOwnerRoutineSchema, { name: 'Brazo' }).error).toBeUndefined();
    expect(run(updateOwnerRoutineSchema, { weekdays: [] }).error).toBeUndefined();
  });

  it('refuses an empty change', () => {
    expect(messageOf(updateOwnerRoutineSchema, {})).toBe('No hay cambios que guardar.');
  });

  it('still refuses an empty name', () => {
    expect(messageOf(updateOwnerRoutineSchema, { name: '' })).toBe('Escribe el nombre de la rutina.');
  });
});

describe('saveOwnerWorkoutLogSchema', () => {
  const body = (set: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
    exercises: [{ exerciseId: ID, sets: [{ reps: 10, weightKg: 40, ...set }], ...extra }],
  });
  const firstSet = (value: unknown) => (run(saveOwnerWorkoutLogSchema, value).value as { exercises: { sets: Record<string, unknown>[] }[] }).exercises[0]!.sets[0]!;

  it('accepts a valid log and defaults the version to 0', () => {
    const result = run(saveOwnerWorkoutLogSchema, body());
    expect(result.error).toBeUndefined();
    expect((result.value as { version: number }).version).toBe(0);
  });

  it.each(['warmup', 'working', 'failure', 'drop'])('accepts the type %s', (type) => {
    expect(firstSet(body({ type })).type).toBe(type);
  });

  it('rejects an unknown type in plain language', () => {
    expect(messageOf(saveOwnerWorkoutLogSchema, body({ type: 'super' }))).toBe('Revisa el tipo de serie.');
  });

  it('leaves the type out when it is not sent', () => {
    expect(firstSet(body())).not.toHaveProperty('type');
  });

  it('ignores extra, doneAt and coachComment', () => {
    const set = firstSet(body({ extra: true, doneAt: '2026-12-09T10:00:00Z', coachComment: 'hola' }));
    expect(set).not.toHaveProperty('extra');
    expect(set).not.toHaveProperty('doneAt');
    expect(set).not.toHaveProperty('coachComment');
  });

  it('ignores extra and coachComment on the exercise', () => {
    const { value } = run(saveOwnerWorkoutLogSchema, body({}, { extra: true, coachComment: 'x', nameSnapshot: 'y' }));
    const first = (value as { exercises: Record<string, unknown>[] }).exercises[0]!;
    expect(first).not.toHaveProperty('extra');
    expect(first).not.toHaveProperty('coachComment');
    expect(first).not.toHaveProperty('nameSnapshot');
  });

  it('keeps the RER range and the 20 sets per exercise', () => {
    expect(messageOf(saveOwnerWorkoutLogSchema, body({ rir: 6 }))).toBe('El RER va de 0 a 5.');
    const sets = Array.from({ length: 21 }, () => ({ reps: 1 }));
    expect(run(saveOwnerWorkoutLogSchema, { exercises: [{ exerciseId: ID, sets }] }).error).toBeDefined();
  });

  it('asks for at least one exercise', () => {
    expect(messageOf(saveOwnerWorkoutLogSchema, { exercises: [] })).toBe('Revisa los datos del entrenamiento.');
  });
});
