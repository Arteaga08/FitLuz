import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createWorkoutLogCodec } from '../../src/services/workoutLogCodec';
import type { StoredWorkoutContent } from '../../src/services/workoutLogCodec';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const cipher = createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical');
const build = () => {
  const logger = { error: vi.fn() };
  return { codec: createWorkoutLogCodec({ cipher, logger }), logger };
};
const logId = () => new Types.ObjectId().toString();
const AAD = (id: string) => `workout_log:${id}:data`;

// Writes a payload the way an older or a broken version would, bypassing the codec.
const seal = (id: string, payload: unknown): string => cipher.encrypt(JSON.stringify(payload), AAD(id));
const raw = (sets: unknown[]) => ({
  sessionTitle: 'Pierna A',
  exercises: [{ id: 'a'.repeat(16), exerciseId: 'b'.repeat(24), nameSnapshot: 'Sentadilla', sets }],
});

describe('workoutLogCodec', () => {
  it('round-trips the new shape, with the time of the tick', () => {
    const { codec } = build();
    const id = logId();
    const content: StoredWorkoutContent = {
      sessionTitle: 'Pierna A',
      exercises: [
        {
          id: 'a'.repeat(16),
          exerciseId: 'b'.repeat(24),
          nameSnapshot: 'Sentadilla',
          measure: 'reps_weight',
          sets: [
            { id: 'c'.repeat(16), type: 'warmup', extra: false, done: true, doneAt: '2026-12-09T15:00:00.000Z', reps: 15, weightKg: 20 },
            { id: 'd'.repeat(16), type: 'working', extra: true, done: false, reps: 8, weightKg: 40, rir: 2, note: 'ok' },
          ],
        },
      ],
    };
    expect(codec.decrypt(id, codec.encrypt(id, content))).toEqual(content);
  });

  it('reads a log saved before B10c-2 as working sets, not extra, and done', () => {
    const { codec } = build();
    const id = logId();
    const stored = codec.decrypt(id, seal(id, raw([{ id: 'c'.repeat(16), reps: 10, weightKg: 40, coachComment: 'Bien' }])));
    expect(stored.exercises[0]!.sets[0]).toEqual({
      id: 'c'.repeat(16),
      type: 'working',
      extra: false,
      done: true,
      reps: 10,
      weightKg: 40,
      coachComment: 'Bien',
    });
  });

  it('reads a log saved before the measure existed as reps and weight, and keeps a duration', () => {
    const { codec } = build();
    const id = logId();
    const old = codec.decrypt(id, seal(id, raw([{ id: 'c'.repeat(16), reps: 10, weightKg: 40 }])));
    expect(old.exercises[0]!.measure).toBe('reps_weight');
    const timed = { sessionTitle: 'x', exercises: [{ ...raw([{ id: 'c'.repeat(16), durationSeconds: 45 }]).exercises[0]!, measure: 'time' }] };
    expect(codec.decrypt(id, seal(id, timed)).exercises[0]).toMatchObject({ measure: 'time', sets: [{ durationSeconds: 45 }] });
  });

  it('refuses a duration that is not whole seconds within two hours', () => {
    const { codec } = build();
    const id = logId();
    expect(() => codec.decrypt(id, seal(id, raw([{ id: 'c'.repeat(16), durationSeconds: 9000 }])))).toThrow(AppError);
  });

  it('does not invent a time of tick for an old log', () => {
    const { codec } = build();
    const id = logId();
    const stored = codec.decrypt(id, seal(id, raw([{ id: 'c'.repeat(16), reps: 10 }])));
    expect(stored.exercises[0]!.sets[0]).not.toHaveProperty('doneAt');
  });

  it.each([
    ['an unknown type', { type: 'superset' }],
    ['a RER above 5', { rir: 9 }],
    ['a negative RER', { rir: -1 }],
    ['a decimal RER', { rir: 1.5 }],
    ['a done that is not a boolean', { done: 'si' }],
    ['an extra that is not a boolean', { extra: 'no' }],
    ['a time of tick that is not a date', { doneAt: 'ayer' }],
    ['a time of tick that is not text', { doneAt: 12 }],
  ])('refuses %s with the generic message and logs only the id', (_label, bad) => {
    const { codec, logger } = build();
    const id = logId();
    const payload = seal(id, raw([{ id: 'c'.repeat(16), reps: 10, ...bad }]));
    expect(() => codec.decrypt(id, payload)).toThrow(AppError);
    expect(logger.error).toHaveBeenCalledWith({ workoutLogId: id }, expect.any(String));
  });

  it('refuses a payload copied from another log', () => {
    const { codec } = build();
    const payload = codec.encrypt(logId(), { sessionTitle: 'x', exercises: [] });
    expect(() => codec.decrypt(logId(), payload)).toThrow(AppError);
  });
});
