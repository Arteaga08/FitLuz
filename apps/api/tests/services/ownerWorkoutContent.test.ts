import type { RoutineExercise, SetType } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { doneExerciseIds, mergeOwnerExercises, publicOwnerContent } from '../../src/services/ownerWorkoutContent';
import type { OwnerExerciseInput } from '../../src/services/ownerWorkoutContent';
import type { StoredOwnerExercise } from '../../src/services/ownerWorkoutLogCodec';
import type { StoredWorkoutSet } from '../../src/services/workoutLogCodec';
import { AppError } from '../../src/utils/AppError';

const PRESS = 'a'.repeat(24);
const ROW = 'b'.repeat(24);
const SQUAT = 'c'.repeat(24);
const NOON = '2026-12-09T18:00:00.000Z';

const routineExercise = (exerciseId: string, name: string, types: SetType[]): RoutineExercise => ({
  exerciseId,
  nameSnapshot: name,
  categoryNameSnapshot: 'Pecho',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: types.map((type) => ({ type, reps: '10', load: '', durationSeconds: null })),
  rest: 90,
  notes: '',
});
const ROUTINE = [routineExercise(PRESS, 'Press inclinado', ['warmup', 'working', 'working', 'drop'])];
const names = new Map([
  [PRESS, 'Press inclinado'],
  [ROW, 'Remo'],
]);

const merge = (input: OwnerExerciseInput[], stored: StoredOwnerExercise[] = [], stampAt: string | null = NOON, routine = ROUTINE) =>
  mergeOwnerExercises(input, { routine, names, measures: new Map(), stored, stampAt });

const aSet = (overrides: Partial<StoredWorkoutSet> = {}): StoredWorkoutSet => ({ id: 'c'.repeat(16), type: 'working', extra: false, done: false, ...overrides });
const storedPress = (sets: StoredWorkoutSet[], overrides: Partial<StoredOwnerExercise> = {}): StoredOwnerExercise => ({
  id: 'e'.repeat(16),
  exerciseId: PRESS,
  nameSnapshot: 'Press inclinado',
  measure: 'reps_weight',
  extra: false,
  sets,
  ...overrides,
});
const press = (sets: object[], extra: object = {}): OwnerExerciseInput => ({ exerciseId: PRESS, sets, ...extra });

describe('mergeOwnerExercises: the sets of an exercise of the routine', () => {
  it('gives each new set the type of the routine set in the same position', () => {
    const [entry] = merge([press([{}, {}, {}, {}])]);
    expect(entry!.extra).toBe(false);
    expect(entry!.nameSnapshot).toBe('Press inclinado');
    expect(entry!.sets.map((set) => set.type)).toEqual(['warmup', 'working', 'working', 'drop']);
    expect(entry!.sets.every((set) => set.extra === false)).toBe(true);
  });

  it('makes a set beyond the routine an extra one, with the type she picked', () => {
    const [entry] = merge([press([{}, {}, {}, {}, { type: 'drop' }, { type: 'failure' }, {}])]);
    expect(entry!.sets.slice(4).map((set) => [set.type, set.extra])).toEqual([
      ['drop', true],
      ['failure', true],
      ['working', true],
    ]);
  });

  it('ignores the type she sends for a set that is in the routine', () => {
    const [entry] = merge([press([{ type: 'drop' }, {}])]);
    expect(entry!.sets[0]!.type).toBe('warmup');
  });

  it('keeps the type, the extra flag and the id of a set that already exists', () => {
    const before = [aSet({ type: 'failure', extra: true, id: '9'.repeat(16) })];
    const [entry] = merge([press([{ id: '9'.repeat(16), type: 'warmup' }], { id: 'e'.repeat(16) })], [storedPress(before)]);
    expect(entry!.id).toBe('e'.repeat(16));
    expect(entry!.sets[0]).toMatchObject({ id: '9'.repeat(16), type: 'failure', extra: true });
  });

  it('keeps using the types it was logged with when the routine changed afterwards', () => {
    const before = [aSet({ id: '1'.repeat(16), type: 'warmup' }), aSet({ id: '2'.repeat(16), type: 'working' })];
    const [entry] = merge(
      [press([{ id: '1'.repeat(16) }, { id: '2'.repeat(16) }, {}], { id: 'e'.repeat(16) })],
      [storedPress(before)],
      NOON,
      [],
    );
    expect(entry!.sets.map((set) => [set.type, set.extra])).toEqual([
      ['warmup', false],
      ['working', false],
      ['working', true],
    ]);
  });

  it('copies the name from the routine, never from what she sends', () => {
    const [entry] = merge([{ ...press([{}]), nameSnapshot: 'Inventado' } as OwnerExerciseInput]);
    expect(entry!.nameSnapshot).toBe('Press inclinado');
  });
});

describe('mergeOwnerExercises: an exercise that is not in the routine', () => {
  it('is marked extra, named from the library, and every set is hers: her type, none of them extra', () => {
    const [entry] = merge([{ exerciseId: ROW, sets: [{}, { type: 'warmup' }, { type: 'drop' }] }]);
    expect(entry).toMatchObject({ exerciseId: ROW, nameSnapshot: 'Remo', extra: true });
    expect(entry!.sets.map((set) => [set.type, set.extra])).toEqual([
      ['working', false],
      ['warmup', false],
      ['drop', false],
    ]);
  });

  it('refuses an exercise the library does not have, in plain language', () => {
    expect(() => merge([{ exerciseId: SQUAT, sets: [{}] }])).toThrow(AppError);
    try {
      merge([{ exerciseId: SQUAT, sets: [{}] }]);
    } catch (error) {
      expect((error as AppError).statusCode).toBe(400);
      expect((error as AppError).message).toBe('Ese ejercicio ya no existe en tu biblioteca.');
    }
  });

  it('treats the second time of an exercise the routine has once as an extra exercise', () => {
    const entries = merge([press([{}]), press([{}])]);
    expect(entries.map((entry) => entry.extra)).toEqual([false, true]);
  });

  it('keeps an extra exercise extra when it is corrected, with its sets', () => {
    const before = storedPress([aSet({ id: '1'.repeat(16), type: 'drop' })], { exerciseId: ROW, nameSnapshot: 'Remo', extra: true });
    const [entry] = merge([{ id: before.id, exerciseId: ROW, sets: [{ id: '1'.repeat(16) }, {}] }], [before]);
    expect(entry).toMatchObject({ extra: true, nameSnapshot: 'Remo' });
    expect(entry!.sets.map((set) => [set.type, set.extra])).toEqual([
      ['drop', false],
      ['working', false],
    ]);
  });

  it('can still name an exercise that is already logged, even if the library lost it', () => {
    const before = storedPress([aSet()], { exerciseId: SQUAT, nameSnapshot: 'Sentadilla', extra: true });
    const [entry] = mergeOwnerExercises([{ id: before.id, exerciseId: SQUAT, sets: [{ id: before.sets[0]!.id }] }], {
      routine: ROUTINE,
      names: new Map([[SQUAT, 'Sentadilla']]),
      measures: new Map(),
      stored: [before],
      stampAt: NOON,
    });
    expect(entry!.nameSnapshot).toBe('Sentadilla');
  });
});

describe('mergeOwnerExercises: ids, ticks and removal', () => {
  it('refuses an id that is not stored, or that belongs to another exercise', () => {
    expect(() => merge([press([{}], { id: 'f'.repeat(16) })])).toThrow(AppError);
    const before = storedPress([aSet()], { exerciseId: ROW, nameSnapshot: 'Remo', extra: true });
    expect(() => merge([press([{}], { id: before.id })], [before])).toThrow(AppError);
  });

  it('lets her remove what she logged: nobody comments on her log', () => {
    const before = [storedPress([aSet()])];
    expect(merge([{ exerciseId: ROW, sets: [{}] }], before).map((entry) => entry.exerciseId)).toEqual([ROW]);
  });

  it('stamps a set that is ticked now, and not when the log is saved on another day', () => {
    expect(merge([press([{ done: true }])], [], NOON)[0]!.sets[0]).toMatchObject({ done: true, doneAt: NOON });
    expect(merge([press([{ done: true }])], [], null)[0]!.sets[0]).not.toHaveProperty('doneAt');
  });

  it('keeps the time of a set that stays ticked, and removes it when she un-ticks it', () => {
    const before = [storedPress([aSet({ done: true, doneAt: '2026-12-09T16:00:00.000Z' })])];
    const kept = merge([press([{ id: 'c'.repeat(16), done: true }], { id: 'e'.repeat(16) })], before, NOON);
    expect(kept[0]!.sets[0]!.doneAt).toBe('2026-12-09T16:00:00.000Z');
    const undone = merge([press([{ id: 'c'.repeat(16), done: false }], { id: 'e'.repeat(16) })], before, NOON);
    expect(undone[0]!.sets[0]).not.toHaveProperty('doneAt');
  });

  it('keeps her notes', () => {
    const [entry] = merge([{ ...press([{ note: 'pesado' }]), note: 'banco a 30°' }]);
    expect(entry!.note).toBe('banco a 30°');
    expect(entry!.sets[0]!.note).toBe('pesado');
  });
});

describe('mergeOwnerExercises: measure', () => {
  const timed = [{ ...routineExercise(PRESS, 'Plancha', ['working']), measure: 'time' as const }];

  it('takes the measure from the routine and keeps durations', () => {
    const [entry] = merge([{ exerciseId: PRESS, sets: [{ durationSeconds: 60, rir: 1 }] }], [], NOON, timed);
    expect(entry).toMatchObject({ measure: 'time', sets: [{ durationSeconds: 60, rir: 1 }] });
  });

  it('refuses reps in a time exercise', () => {
    expect(() => merge([{ exerciseId: PRESS, sets: [{ reps: 5 }] }], [], NOON, timed)).toThrow();
  });

  it('takes the measure of an extra exercise from the library', () => {
    const [entry] = mergeOwnerExercises([{ exerciseId: ROW, sets: [{ durationSeconds: 30 }] }], {
      routine: [],
      names,
      measures: new Map([[ROW, 'time' as const]]),
      stored: [],
      stampAt: NOON,
    });
    expect(entry).toMatchObject({ extra: true, measure: 'time' });
  });
});

describe('doneExerciseIds', () => {
  it('lists the exercises of the routine with at least one set done, once each', () => {
    const entries = [
      storedPress([aSet({ done: true })]),
      storedPress([aSet({ done: true })], { id: '2'.repeat(16) }),
      storedPress([aSet({ done: false })], { id: '3'.repeat(16), exerciseId: SQUAT }),
      storedPress([aSet({ done: true })], { id: '4'.repeat(16), exerciseId: ROW, extra: true }),
    ];
    expect(doneExerciseIds(entries)).toEqual([PRESS]);
  });
});

describe('publicOwnerContent', () => {
  it('lists the fields one by one: no doneAt, no coachComment and nothing else a blob might carry', () => {
    const entry = storedPress([aSet({ done: true, doneAt: NOON, reps: 8, weightKg: 40, rir: 1, note: 'ok', coachComment: 'no debería' })], { note: 'n' });
    const dirty = { ...entry, coachComment: 'x', secret: 'y' } as unknown as StoredOwnerExercise;
    const { exercises } = publicOwnerContent({ sessionTitle: 'Empuje', exercises: [dirty] });
    expect(Object.keys(exercises[0]!).sort()).toEqual(['exerciseId', 'extra', 'id', 'measure', 'nameSnapshot', 'note', 'sets']);
    expect(Object.keys(exercises[0]!.sets[0]!).sort()).toEqual(['done', 'extra', 'id', 'note', 'reps', 'rir', 'type', 'weightKg']);
  });
});
