import type { PlanContent } from '@app/shared';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createPlanCodec } from '../../src/services/planCodec';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const cipher = createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical');
const build = () => {
  const logger = { error: vi.fn() };
  return { codec: createPlanCodec({ cipher, logger }), logger };
};
const id = () => new Types.ObjectId().toString();

const content = (): PlanContent => ({
  routine: {
    baseWeek: [
      {
        weekday: 'mon',
        title: 'Pierna',
        exercises: [
          {
            exerciseId: id(),
            nameSnapshot: 'Sentadilla',
            categoryNameSnapshot: 'Cuádriceps',
            equipmentNameSnapshot: 'Barra',
            series: [
              { type: 'warmup', reps: '15', load: '' },
              { type: 'working', reps: '8-12', load: '40 kg' },
            ],
            rest: 90,
            notes: 'Espalda recta',
          },
        ],
      },
    ],
    overrides: [{ weekNumber: 2, weekday: 'mon', session: null }],
  },
  diet: {
    days: [{ weekday: 'mon', meals: [{ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '1 taza' }], notes: '' }] }],
    notes: 'Para diabético tipo 2',
  },
});

describe('planCodec', () => {
  it('round-trips the content', () => {
    const { codec } = build();
    const planId = id();
    const input = content();
    expect(codec.decrypt(planId, codec.encrypt(planId, input))).toEqual(input);
  });

  it('stores a v1 ciphertext with nothing readable inside', () => {
    const { codec } = build();
    const payload = codec.encrypt(id(), content());
    expect(payload.startsWith('v1:')).toBe(true);
    for (const text of ['Sentadilla', 'Avena', 'diabético', 'baseWeek']) expect(payload).not.toContain(text);
  });

  it('rejects a payload copied to another plan with a generic 500 and a log with only the id', () => {
    const { codec, logger } = build();
    const payload = codec.encrypt(id(), content());
    const otherId = id();
    let thrown: unknown;
    try {
      codec.decrypt(otherId, payload);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({ statusCode: 500, message: expect.stringContaining('No pudimos abrir este plan') });
    expect(logger.error).toHaveBeenCalledWith({ planId: otherId }, expect.any(String));
  });

  it('rejects an exercise with the old shape, an unknown set type or a text rest', () => {
    const { codec } = build();
    const exercise = content().routine.baseWeek[0]!.exercises[0]!;
    const { series: _series, ...withoutSeries } = exercise;
    const broken = [
      { ...withoutSeries, sets: 4, reps: '8-12', load: '40 kg', rest: '90 s' },
      { ...exercise, series: [{ type: 'superset', reps: '8', load: '' }] },
      { ...exercise, series: [{ type: 'working', reps: 8, load: '' }] },
      { ...exercise, rest: '90 s' },
    ];
    for (const entry of broken) {
      const planId = id();
      const value = { ...content(), routine: { baseWeek: [{ weekday: 'mon', title: '', exercises: [entry] }], overrides: [] } };
      const payload = cipher.encrypt(JSON.stringify(value), `plan:${planId}:content`);
      expect(() => codec.decrypt(planId, payload)).toThrow(AppError);
    }
  });

  it('accepts a rest that was not said', () => {
    const { codec } = build();
    const planId = id();
    const input = content();
    input.routine.baseWeek[0]!.exercises[0]!.rest = null;
    expect(codec.decrypt(planId, codec.encrypt(planId, input))).toEqual(input);
  });

  it('rejects a payload that decrypts but has the wrong shape', () => {
    const { codec, logger } = build();
    const planId = id();
    const payload = cipher.encrypt(JSON.stringify({ routine: 'nope' }), `plan:${planId}:content`);
    expect(() => codec.decrypt(planId, payload)).toThrow(AppError);
    expect(logger.error).toHaveBeenCalledWith({ planId }, expect.any(String));
  });
});
