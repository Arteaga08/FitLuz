import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createOwnerWorkoutLogCodec } from '../../src/services/ownerWorkoutLogCodec';
import type { StoredOwnerContent } from '../../src/services/ownerWorkoutLogCodec';
import { createWorkoutLogCodec } from '../../src/services/workoutLogCodec';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const cipher = createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical');
const build = () => {
  const logger = { error: vi.fn() };
  return { codec: createOwnerWorkoutLogCodec({ cipher, logger }), logger };
};
const logId = () => new Types.ObjectId().toString();
const AAD = (id: string) => `owner_workout_log:${id}:data`;
const seal = (id: string, payload: unknown): string => cipher.encrypt(JSON.stringify(payload), AAD(id));

const exercise = (overrides: Record<string, unknown> = {}, sets: unknown[] = [{ id: 'c'.repeat(16), reps: 10 }]) => ({
  id: 'a'.repeat(16),
  exerciseId: 'b'.repeat(24),
  nameSnapshot: 'Press inclinado',
  extra: false,
  sets,
  ...overrides,
});
const raw = (exercises: unknown[]) => ({ sessionTitle: 'Empuje', exercises });

describe('ownerWorkoutLogCodec', () => {
  it('round-trips the content, with the extra exercise, the extra set and the time of the tick', () => {
    const { codec } = build();
    const id = logId();
    const content: StoredOwnerContent = {
      sessionTitle: 'Empuje',
      exercises: [
        {
          id: 'a'.repeat(16),
          exerciseId: 'b'.repeat(24),
          nameSnapshot: 'Press inclinado',
          measure: 'reps_weight' as const,
          extra: false,
          sets: [
            { id: 'c'.repeat(16), type: 'warmup', extra: false, done: true, doneAt: '2026-12-09T15:00:00.000Z', reps: 15, weightKg: 20 },
            { id: 'd'.repeat(16), type: 'drop', extra: true, done: false, reps: 8, weightKg: 40, rir: 2, note: 'ok' },
          ],
        },
        {
          id: 'e'.repeat(16),
          exerciseId: 'f'.repeat(24),
          nameSnapshot: 'Remo',
          measure: 'reps_weight' as const,
          extra: true,
          note: 'de hoy',
          sets: [{ id: '1'.repeat(16), type: 'working', extra: false, done: true, doneAt: '2026-12-09T15:10:00.000Z' }],
        },
      ],
    };
    expect(codec.decrypt(id, codec.encrypt(id, content))).toEqual(content);
  });

  it('refuses an exercise without its extra flag, or with one that is not a boolean', () => {
    const { codec, logger } = build();
    const id = logId();
    const missing = exercise();
    delete (missing as Record<string, unknown>).extra;
    expect(() => codec.decrypt(id, seal(id, raw([missing])))).toThrow(AppError);
    expect(() => codec.decrypt(id, seal(id, raw([exercise({ extra: 'si' })])))).toThrow(AppError);
    expect(logger.error).toHaveBeenCalledWith({ ownerWorkoutLogId: id }, expect.any(String));
  });

  it.each([
    ['an unknown type', { type: 'superset' }],
    ['a RER above 5', { rir: 9 }],
    ['a done that is not a boolean', { done: 'si' }],
    ['a time of tick that is not a date', { doneAt: 'ayer' }],
  ])('refuses %s with the generic message and logs only the id', (_label, bad) => {
    const { codec, logger } = build();
    const id = logId();
    const payload = seal(id, raw([exercise({}, [{ id: 'c'.repeat(16), reps: 10, ...bad }])]));
    expect(() => codec.decrypt(id, payload)).toThrow(AppError);
    expect(logger.error).toHaveBeenCalledWith({ ownerWorkoutLogId: id }, expect.any(String));
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('Press inclinado');
  });

  it('refuses a payload copied from another owner log', () => {
    const { codec } = build();
    const payload = codec.encrypt(logId(), { sessionTitle: 'x', exercises: [] });
    expect(() => codec.decrypt(logId(), payload)).toThrow(AppError);
  });

  it("refuses a patient's workout log copied into hers, and hers into a patient's", () => {
    const { codec } = build();
    const patientCodec = createWorkoutLogCodec({ cipher, logger: { error: vi.fn() } });
    const id = logId();
    const patientPayload = patientCodec.encrypt(id, { sessionTitle: 'x', exercises: [] });
    expect(() => codec.decrypt(id, patientPayload)).toThrow(AppError);
    const ownerPayload = codec.encrypt(id, { sessionTitle: 'x', exercises: [] });
    expect(() => patientCodec.decrypt(id, ownerPayload)).toThrow(AppError);
  });
});
