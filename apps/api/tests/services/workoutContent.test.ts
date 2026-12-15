import type { SetType } from '@app/shared';
import { describe, expect, it } from 'vitest';
import type { StoredWorkoutExercise, StoredWorkoutSet } from '../../src/services/workoutLogCodec';
import { mergePatientExercises, mergeSetList, publicContent } from '../../src/services/workoutContent';
import type { PatientSetInput } from '../../src/services/workoutContent';
import { AppError } from '../../src/utils/AppError';

const SQUAT = 'b'.repeat(24);
const NOON = '2026-12-09T18:00:00.000Z';
const names = new Map([[SQUAT, 'Sentadilla']]);
const PLAN: SetType[] = ['warmup', 'working', 'working', 'drop'];
const planTypes = new Map([[SQUAT, PLAN]]);

const merge = (sets: object[], stored: StoredWorkoutExercise[] = [], stampAt: string | null = NOON, types = planTypes) =>
  mergePatientExercises(
    [{ ...(stored[0] ? { id: stored[0].id } : {}), exerciseId: SQUAT, sets }],
    names,
    stored,
    { planTypes: types, measures: new Map(), stampAt },
  )[0]!.sets;

const stored = (sets: StoredWorkoutSet[]): StoredWorkoutExercise[] => [
  { id: 'e'.repeat(16), exerciseId: SQUAT, nameSnapshot: 'Sentadilla', measure: 'reps_weight', sets },
];
const aSet = (overrides: Partial<StoredWorkoutSet> = {}): StoredWorkoutSet => ({
  id: 'c'.repeat(16),
  type: 'working',
  extra: false,
  done: false,
  ...overrides,
});

describe('mergePatientExercises: type and extra come from the plan', () => {
  it('gives each new set the type of the plan set in the same position', () => {
    const sets = merge([{}, {}, {}, {}]);
    expect(sets.map((set) => set.type)).toEqual(PLAN);
    expect(sets.every((set) => set.extra === false)).toBe(true);
  });

  it('makes a set beyond the plan a working, extra one', () => {
    const sets = merge([{}, {}, {}, {}, {}, {}]);
    expect(sets.slice(4).map((set) => [set.type, set.extra])).toEqual([
      ['working', true],
      ['working', true],
    ]);
  });

  it('ignores a type or extra sent by the patient', () => {
    const sets = merge([{ type: 'drop', extra: true }]);
    expect(sets[0]).toMatchObject({ type: 'warmup', extra: false });
  });

  it('keeps the type and the extra of a stored set, whatever the plan says now', () => {
    const before = stored([aSet({ type: 'drop', extra: false }), aSet({ id: 'd'.repeat(16), type: 'working', extra: true })]);
    const sets = merge(
      [{ id: 'c'.repeat(16) }, { id: 'd'.repeat(16) }],
      before,
      null,
      new Map([[SQUAT, ['warmup', 'warmup']]]),
    );
    expect(sets.map((set) => [set.type, set.extra])).toEqual([
      ['drop', false],
      ['working', true],
    ]);
  });

  it('treats every set as extra when the exercise has no plan types', () => {
    const sets = merge([{}, {}], [], NOON, new Map());
    expect(sets.map((set) => [set.type, set.extra])).toEqual([
      ['working', true],
      ['working', true],
    ]);
  });
});

describe('mergePatientExercises: RER and the tick', () => {
  it('keeps the RER and drops it when it is not sent again', () => {
    const first = merge([{ rir: 2 }]);
    expect(first[0]!.rir).toBe(2);
    const second = merge([{ id: first[0]!.id }], stored(first), null);
    expect(second[0]).not.toHaveProperty('rir');
  });

  it('stamps the time when a set goes from not done to done, on the day of the log', () => {
    expect(merge([{ done: true }])[0]).toMatchObject({ done: true, doneAt: NOON });
  });

  it('does not stamp a time when saving on another day', () => {
    const set = merge([{ done: true }], [], null)[0]!;
    expect(set.done).toBe(true);
    expect(set).not.toHaveProperty('doneAt');
  });

  it('keeps the first time while the set stays done', () => {
    const before = stored([aSet({ done: true, doneAt: '2026-12-09T15:00:00.000Z' })]);
    expect(merge([{ id: 'c'.repeat(16), done: true }], before)[0]!.doneAt).toBe('2026-12-09T15:00:00.000Z');
  });

  it('does not invent a time for a set that was already done without one', () => {
    const before = stored([aSet({ done: true })]);
    expect(merge([{ id: 'c'.repeat(16), done: true }], before)[0]).not.toHaveProperty('doneAt');
  });

  it('removes the time when the set is un-ticked, and stamps a new one when it is ticked again', () => {
    const before = stored([aSet({ done: true, doneAt: '2026-12-09T15:00:00.000Z' })]);
    const off = merge([{ id: 'c'.repeat(16), done: false }], before);
    expect(off[0]).toMatchObject({ done: false });
    expect(off[0]).not.toHaveProperty('doneAt');
    expect(merge([{ id: 'c'.repeat(16), done: true }], stored(off))[0]!.doneAt).toBe(NOON);
  });

  it('treats a set sent without done as not done', () => {
    expect(merge([{}])[0]).toMatchObject({ done: false });
  });

  it('still refuses to remove a set she commented on', () => {
    const before = stored([aSet({ coachComment: 'Baja el peso' })]);
    expect(() => merge([], before)).toThrow(AppError);
  });
});

describe('publicContent', () => {
  it('removes the time of each tick and keeps the rest', () => {
    const content = { sessionTitle: 'Pierna A', exercises: stored([aSet({ done: true, doneAt: NOON, reps: 8, rir: 1 })]) };
    const set = publicContent(content).exercises[0]!.sets[0]!;
    expect(set).toEqual({ id: 'c'.repeat(16), type: 'working', extra: false, done: true, reps: 8, rir: 1 });
    expect(Object.keys(set)).not.toContain('doneAt');
  });

  it('lets through only the known fields, even if a stored blob carries others', () => {
    const exercise = { ...stored([aSet({ reps: 8, secret: 'x' } as Partial<StoredWorkoutSet>)])[0]!, leaked: 'y' };
    const out = publicContent({ sessionTitle: 'Pierna A', exercises: [exercise] });
    expect(JSON.stringify(out)).not.toMatch(/secret|leaked/);
    expect(Object.keys(out.exercises[0]!).sort()).toEqual(['exerciseId', 'id', 'measure', 'nameSnapshot', 'sets']);
  });
});

describe('mergeSetList: the slot of each new set is up to the caller', () => {
  const slotFor = (position: number, input: PatientSetInput & { type?: SetType }) =>
    position < 1 ? { type: 'warmup' as SetType, extra: false } : { type: input.type ?? 'working', extra: true };

  it('asks the caller for the type and the extra flag of each new set', () => {
    const sets = mergeSetList([{}, { type: 'drop' }, {}], [], slotFor, 'reps_weight', NOON);
    expect(sets.map((set) => [set.type, set.extra])).toEqual([
      ['warmup', false],
      ['drop', true],
      ['working', true],
    ]);
  });

  it('keeps the type and the extra flag of a set that already exists, whatever the caller says', () => {
    const before = [aSet({ type: 'failure', extra: true })];
    const sets = mergeSetList([{ id: before[0]!.id, type: 'drop' }], before, slotFor, 'reps_weight', NOON);
    expect(sets[0]).toMatchObject({ id: before[0]!.id, type: 'failure', extra: true });
  });

  it('stamps the tick like the patient side does', () => {
    expect(mergeSetList([{ done: true }], [], slotFor, 'reps_weight', NOON)[0]!.doneAt).toBe(NOON);
    expect(mergeSetList([{ done: true }], [], slotFor, 'reps_weight', null)[0]).not.toHaveProperty('doneAt');
  });
});

describe('mergePatientExercises: the measure decides what a set may carry', () => {
  const time = new Map<string, 'time'>([[SQUAT, 'time']]);
  const mergeTime = (sets: object[], stored: StoredWorkoutExercise[] = []) =>
    mergePatientExercises([{ ...(stored[0] ? { id: stored[0].id } : {}), exerciseId: SQUAT, sets }], names, stored, {
      planTypes,
      measures: time,
      stampAt: NOON,
    })[0]!;

  it('keeps the duration of a time exercise and snapshots its measure', () => {
    const entry = mergeTime([{ durationSeconds: 45, rir: 2, done: true }]);
    expect(entry.measure).toBe('time');
    expect(entry.sets[0]).toMatchObject({ durationSeconds: 45, rir: 2 });
    expect(publicContent({ sessionTitle: 'x', exercises: [entry] }).exercises[0]).toMatchObject({ measure: 'time' });
  });

  it.each([{ reps: 10 }, { weightKg: 20 }])('refuses reps or weight in a time exercise (%o)', (set) => {
    expect(() => mergeTime([set])).toThrow(AppError);
  });

  it('refuses a duration in a reps_weight exercise', () => {
    expect(() => merge([{ durationSeconds: 30 }])).toThrow(AppError);
  });

  it('keeps the measure the log was first saved with, whatever the plan says now', () => {
    const before = mergeTime([{ durationSeconds: 30 }]);
    // merge() passes no measures, so only the stored one can say it is a time exercise.
    expect(() => merge([{ reps: 10 }], [before])).toThrow(AppError);
  });
});
