import type Joi from 'joi';
import { describe, expect, it } from 'vitest';
import { saveWorkoutLogSchema, workoutSessionQuerySchema } from '../../src/validators/workoutLogValidators';

const run = (schema: Joi.ObjectSchema, value: unknown) => schema.validate(value, { abortEarly: false, stripUnknown: true, convert: true });
const messageOf = (value: unknown) => run(saveWorkoutLogSchema, value).error?.details.map((d) => d.message).join(' ');
const ID = 'a'.repeat(24);
const body = (set: Record<string, unknown> = {}, sets?: unknown[]) => ({
  exercises: [{ exerciseId: ID, sets: sets ?? [{ reps: 10, weightKg: 40, ...set }] }],
});
const firstSet = (value: unknown) => (run(saveWorkoutLogSchema, value).value as { exercises: { sets: Record<string, unknown>[] }[] }).exercises[0]!.sets[0]!;

describe('saveWorkoutLogSchema: RER and done', () => {
  it.each([0, 3, 5])('accepts a RER of %i', (rir) => {
    expect(run(saveWorkoutLogSchema, body({ rir })).error).toBeUndefined();
  });

  it('accepts a set without RER', () => {
    expect(run(saveWorkoutLogSchema, body()).error).toBeUndefined();
    expect(firstSet(body())).not.toHaveProperty('rir');
  });

  it.each([-1, 6, 2.5, 'x'])('rejects a RER of %s in plain language', (rir) => {
    expect(messageOf(body({ rir }))).toBe('El RER va de 0 a 5.');
  });

  it('reads done as a boolean and defaults it to false', () => {
    expect(firstSet(body({ done: true })).done).toBe(true);
    expect(firstSet(body()).done).toBe(false);
  });

  it('rejects a done that is not a boolean', () => {
    expect(run(saveWorkoutLogSchema, body({ done: 'quizá' })).error).toBeDefined();
  });

  it('ignores type, extra and doneAt: the server sets them', () => {
    const set = firstSet(body({ type: 'drop', extra: true, doneAt: '2026-12-09T10:00:00.000Z' }));
    expect(set).not.toHaveProperty('type');
    expect(set).not.toHaveProperty('extra');
    expect(set).not.toHaveProperty('doneAt');
  });

  it('keeps the maximum of 20 sets per exercise', () => {
    const sets = (count: number) => Array.from({ length: count }, () => ({ reps: 10 }));
    expect(run(saveWorkoutLogSchema, body({}, sets(20))).error).toBeUndefined();
    expect(run(saveWorkoutLogSchema, body({}, sets(21))).error).toBeDefined();
  });
});

describe('workoutSessionQuerySchema', () => {
  it('needs the session as a calendar day', () => {
    expect(run(workoutSessionQuerySchema, { session: '2026-12-09' }).error).toBeUndefined();
    expect(run(workoutSessionQuerySchema, {}).error).toBeDefined();
    expect(run(workoutSessionQuerySchema, { session: 'mañana' }).error).toBeDefined();
  });

  it('the body no longer carries the session', () => {
    expect((run(saveWorkoutLogSchema, { ...body(), sessionDay: '2026-12-09' }).value as Record<string, unknown>).sessionDay).toBeUndefined();
  });
});
