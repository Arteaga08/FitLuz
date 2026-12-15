import type { ExerciseMeasure, SetType } from '@app/shared';
import { describe, expect, it } from 'vitest';
import {
  compareSet,
  pairedEntry,
  summarizeAgainst,
  summarizeOwnerWorkout,
  summarizeTraining,
  summarizeWorkout,
  workoutTimes,
} from '../../src/services/workoutProgress';
import type { StoredOwnerContent } from '../../src/services/ownerWorkoutLogCodec';
import type { StoredWorkoutContent, StoredWorkoutExercise, StoredWorkoutSet } from '../../src/services/workoutLogCodec';

const SQUAT = 'b'.repeat(24);
const PRESS = 'c'.repeat(24);

let counter = 0;
const nextId = () => (counter++).toString(16).padStart(16, '0');
const aSet = (overrides: Partial<StoredWorkoutSet> = {}): StoredWorkoutSet => ({
  id: nextId(),
  type: 'working',
  extra: false,
  done: true,
  ...overrides,
});
const log = (exercises: { exerciseId?: string; measure?: ExerciseMeasure; sets: StoredWorkoutSet[] }[]): StoredWorkoutContent => ({
  sessionTitle: 'Pierna A',
  exercises: exercises.map((exercise) => ({
    id: nextId(),
    exerciseId: exercise.exerciseId ?? SQUAT,
    nameSnapshot: 'Sentadilla',
    measure: exercise.measure ?? 'reps_weight',
    sets: exercise.sets,
  })),
});
const squat = (...sets: StoredWorkoutSet[]) => log([{ sets }]);
// Every exercise had its last time in the same log: the plain case of a comparison.
const summarize = (current: StoredWorkoutContent, previous: StoredWorkoutContent | null) =>
  summarizeWorkout(
    current,
    current.exercises.map((_, index) => (previous ? pairedEntry(previous.exercises, current.exercises, index) : undefined)),
  );
const changes = (current: StoredWorkoutContent, previous: StoredWorkoutContent | null, exercise = 0) =>
  summarize(current, previous).summary.exercises[exercise]!.sets.map((set) => set.change);
const resultOf = (current: StoredWorkoutContent, previous: StoredWorkoutContent | null, exercise = 0) =>
  summarize(current, previous).summary.exercises[exercise]!.result;

describe('compareSet', () => {
  it('lets the weight decide before the reps', () => {
    expect(compareSet({ weightKg: 50, reps: 5 }, { weightKg: 40, reps: 12 })).toBe('up');
    expect(compareSet({ weightKg: 30, reps: 20 }, { weightKg: 40, reps: 8 })).toBe('down');
  });

  it('lets the reps decide at the same weight, and the RER at the same reps', () => {
    expect(compareSet({ weightKg: 40, reps: 9 }, { weightKg: 40, reps: 8 })).toBe('up');
    expect(compareSet({ weightKg: 40, reps: 7 }, { weightKg: 40, reps: 8 })).toBe('down');
    expect(compareSet({ weightKg: 40, reps: 8, rir: 3 }, { weightKg: 40, reps: 8, rir: 1 })).toBe('up');
    expect(compareSet({ weightKg: 40, reps: 8, rir: 0 }, { weightKg: 40, reps: 8, rir: 2 })).toBe('down');
  });

  it('is the same when nothing differs', () => {
    expect(compareSet({ weightKg: 40, reps: 8, rir: 2 }, { weightKg: 40, reps: 8, rir: 2 })).toBe('same');
  });

  it('moves to the next criterion when one side lacks a value', () => {
    expect(compareSet({ reps: 10 }, { weightKg: 40, reps: 8 })).toBe('up');
    expect(compareSet({ weightKg: 40, reps: 8 }, { weightKg: 40, reps: 8, rir: 2 })).toBe('same');
    expect(compareSet({}, {})).toBe('same');
  });

  it('treats a RER of 0 as a value, not as a missing one', () => {
    expect(compareSet({ weightKg: 40, reps: 8, rir: 0 }, { weightKg: 40, reps: 8 })).toBe('same');
    expect(compareSet({ weightKg: 40, reps: 8, rir: 1 }, { weightKg: 40, reps: 8, rir: 0 })).toBe('up');
  });
});

describe('summarizeWorkout: progress of an exercise', () => {
  const before = squat(aSet({ weightKg: 40, reps: 8 }), aSet({ weightKg: 40, reps: 8 }));

  it('compares each set with the one of the same number', () => {
    const today = squat(aSet({ weightKg: 42.5, reps: 8 }), aSet({ weightKg: 40, reps: 8 }));
    expect(changes(today, before)).toEqual(['up', 'same']);
  });

  it('progressed: some up and none down. regressed: some down and none up. same: the rest', () => {
    expect(resultOf(squat(aSet({ weightKg: 45, reps: 8 }), aSet({ weightKg: 40, reps: 8 })), before)).toBe('progressed');
    expect(resultOf(squat(aSet({ weightKg: 35, reps: 8 }), aSet({ weightKg: 40, reps: 8 })), before)).toBe('regressed');
    expect(resultOf(squat(aSet({ weightKg: 40, reps: 8 }), aSet({ weightKg: 40, reps: 8 })), before)).toBe('same');
    expect(resultOf(squat(aSet({ weightKg: 45, reps: 8 }), aSet({ weightKg: 35, reps: 8 })), before)).toBe('same');
  });

  it('has no result without a previous log', () => {
    const summary = summarize(before, null).summary;
    expect(summary.exercises[0]!.result).toBeNull();
    expect(summary.exercises[0]!.sets.every((set) => set.change === null && set.previous === null)).toBe(true);
  });

  it('has no result for an exercise that was not in the previous log', () => {
    const today = log([{ exerciseId: PRESS, sets: [aSet({ weightKg: 20, reps: 10 })] }]);
    expect(resultOf(today, before)).toBeNull();
  });

  it('has no result when nothing could be compared', () => {
    const onlyWarmups = squat(aSet({ type: 'warmup', weightKg: 20, reps: 15 }));
    expect(resultOf(squat(aSet({ weightKg: 40, reps: 8 })), onlyWarmups)).toBeNull();
  });

  it('leaves warm-up and drop sets out of the comparison, and numbers only the ones that count', () => {
    const previous = squat(aSet({ type: 'warmup', weightKg: 20, reps: 15 }), aSet({ weightKg: 40, reps: 8 }), aSet({ type: 'drop', weightKg: 30, reps: 12 }));
    const today = squat(aSet({ type: 'warmup', weightKg: 20, reps: 20 }), aSet({ weightKg: 45, reps: 8 }), aSet({ type: 'drop', weightKg: 10, reps: 5 }));
    expect(changes(today, previous)).toEqual([null, 'up', null]);
    expect(resultOf(today, previous)).toBe('progressed');
  });

  it('counts failure sets', () => {
    const previous = squat(aSet({ type: 'failure', weightKg: 40, reps: 8 }));
    expect(changes(squat(aSet({ type: 'failure', weightKg: 40, reps: 10 })), previous)).toEqual(['up']);
  });

  it('marks an extra set as extra and does not let it change the result', () => {
    const today = squat(aSet({ weightKg: 40, reps: 8 }), aSet({ weightKg: 40, reps: 8 }), aSet({ extra: true, weightKg: 100, reps: 20 }));
    expect(changes(today, before)).toEqual(['same', 'same', 'extra']);
    expect(resultOf(today, before)).toBe('same');
  });

  it('does not number the extra sets of the previous log', () => {
    const previous = squat(aSet({ weightKg: 40, reps: 8 }), aSet({ extra: true, weightKg: 90, reps: 10 }));
    expect(changes(squat(aSet({ weightKg: 40, reps: 8 })), previous)).toEqual(['same']);
  });

  it('skips a set that is not done', () => {
    const today = squat(aSet({ done: false, weightKg: 99, reps: 99 }), aSet({ weightKg: 40, reps: 8 }));
    expect(changes(today, before)).toEqual([null, 'same']);
  });

  it('leaves a set without a pair unmarked when it has fewer sets before it', () => {
    const today = squat(aSet({ weightKg: 40, reps: 8 }), aSet({ weightKg: 40, reps: 8 }), aSet({ weightKg: 40, reps: 8 }));
    expect(changes(today, before)).toEqual(['same', 'same', null]);
  });

  it('gives the numbers of the paired set for the "before" column', () => {
    const today = squat(aSet({ weightKg: 42.5, reps: 8 }));
    const previous = squat(aSet({ weightKg: 40, reps: 7, rir: 2 }));
    expect(summarize(today, previous).summary.exercises[0]!.sets[0]!.previous).toEqual({ weightKg: 40, reps: 7, rir: 2 });
  });

  it('pairs the second entry of a repeated exercise with the second of the previous log', () => {
    const previous = log([
      { sets: [aSet({ weightKg: 40, reps: 8 })] },
      { sets: [aSet({ weightKg: 60, reps: 8 })] },
    ]);
    const today = log([
      { sets: [aSet({ weightKg: 40, reps: 8 })] },
      { sets: [aSet({ weightKg: 65, reps: 8 })] },
    ]);
    expect([resultOf(today, previous, 0), resultOf(today, previous, 1)]).toEqual(['same', 'progressed']);
  });

  it('names each exercise by its entry id', () => {
    const today = squat(aSet({ weightKg: 40, reps: 8 }));
    const summary = summarize(today, before).summary;
    expect(summary.exercises[0]!.entryId).toBe(today.exercises[0]!.id);
    expect(summary.exercises[0]!.sets[0]!.setId).toBe(today.exercises[0]!.sets[0]!.id);
  });
});

describe('summarizeWorkout: totals', () => {
  it('counts every done set of every type, extras included, and not the ones left undone', () => {
    const types: SetType[] = ['warmup', 'working', 'failure', 'drop'];
    const today = squat(...types.map((type) => aSet({ type, weightKg: 10, reps: 10 })), aSet({ extra: true, weightKg: 10, reps: 10 }), aSet({ done: false }));
    expect(summarize(today, null).summary.setCount).toBe(5);
  });

  it('adds reps times kilos of the done sets, treating a missing value as 0, rounded to 2 decimals', () => {
    const today = squat(aSet({ weightKg: 42.5, reps: 8 }), aSet({ weightKg: 33.33, reps: 3 }), aSet({ reps: 10 }), aSet({ weightKg: 100 }), aSet({ done: false, weightKg: 500, reps: 5 }));
    expect(summarize(today, null).summary.volumeKg).toBe(439.99);
  });

  it('compares the volume with the previous log', () => {
    const summary = summarize(squat(aSet({ weightKg: 50, reps: 10 })), squat(aSet({ weightKg: 40, reps: 10 }))).summary;
    expect([summary.volumeKg, summary.previousVolumeKg, summary.volumeDiffKg]).toEqual([500, 400, 100]);
    expect(summarize(squat(aSet({ weightKg: 30, reps: 10 })), squat(aSet({ weightKg: 40, reps: 10 }))).summary.volumeDiffKg).toBe(-100);
  });

  it('has no previous volume nor difference without a previous log', () => {
    const summary = summarize(squat(aSet({ weightKg: 50, reps: 10 })), null).summary;
    expect([summary.previousVolumeKg, summary.volumeDiffKg]).toEqual([null, null]);
  });

  it('counts the exercises that progressed', () => {
    const previous = log([
      { exerciseId: SQUAT, sets: [aSet({ weightKg: 40, reps: 8 })] },
      { exerciseId: PRESS, sets: [aSet({ weightKg: 20, reps: 8 })] },
    ]);
    const today = log([
      { exerciseId: SQUAT, sets: [aSet({ weightKg: 45, reps: 8 })] },
      { exerciseId: PRESS, sets: [aSet({ weightKg: 15, reps: 8 })] },
    ]);
    expect(summarize(today, previous).summary.progressedCount).toBe(1);
  });
});

describe('workoutTimes and the duration', () => {
  const at = (iso: string, overrides: Partial<StoredWorkoutSet> = {}) => aSet({ doneAt: iso, ...overrides });

  it('takes the first and the last tick, in whatever order the sets are', () => {
    const today = log([
      { sets: [at('2026-12-09T17:30:00.000Z'), at('2026-12-09T17:05:00.000Z')] },
      { exerciseId: PRESS, sets: [at('2026-12-09T17:57:00.000Z')] },
    ]);
    expect(workoutTimes(today)).toEqual({ startedAt: '2026-12-09T17:05:00.000Z', finishedAt: '2026-12-09T17:57:00.000Z' });
    expect(summarize(today, null).summary.durationMinutes).toBe(52);
    expect(summarize(today, null)).toMatchObject({ startedAt: '2026-12-09T17:05:00.000Z', finishedAt: '2026-12-09T17:57:00.000Z' });
  });

  it('rounds the duration to whole minutes', () => {
    const today = squat(at('2026-12-09T17:00:00.000Z'), at('2026-12-09T17:10:40.000Z'));
    expect(summarize(today, null).summary.durationMinutes).toBe(11);
  });

  it('is 0 minutes with a single tick', () => {
    expect(summarize(squat(at('2026-12-09T17:00:00.000Z')), null).summary.durationMinutes).toBe(0);
  });

  it('has no times and no duration when no set has a time of tick', () => {
    const today = squat(aSet(), aSet({ done: false }));
    expect(workoutTimes(today)).toEqual({ startedAt: null, finishedAt: null });
    expect(summarize(today, null).summary.durationMinutes).toBeNull();
  });

  it('ignores the time of a set that is not done', () => {
    const today = squat(at('2026-12-09T17:00:00.000Z', { done: false }), at('2026-12-09T17:20:00.000Z'));
    expect(workoutTimes(today).startedAt).toBe('2026-12-09T17:20:00.000Z');
  });
});

describe('summarizeAgainst: the previous entry of each exercise comes from the caller', () => {
  const entryOf = (content: StoredWorkoutContent, index = 0) => content.exercises[index]!;

  it('compares each exercise with the entry the caller hands it, even when they come from different logs', () => {
    const current = log([{ exerciseId: SQUAT, sets: [aSet({ weightKg: 50, reps: 8 })] }, { exerciseId: PRESS, sets: [aSet({ weightKg: 30, reps: 8 })] }]);
    const olderSquat = squat(aSet({ weightKg: 40, reps: 8 }));
    const olderPress = log([{ exerciseId: PRESS, sets: [aSet({ weightKg: 35, reps: 8 })] }]);
    const { summary } = summarizeAgainst(current, [entryOf(olderSquat), entryOf(olderPress)], { previous: 640, comparable: 640 });
    expect(summary.exercises.map((exercise) => exercise.result)).toEqual(['progressed', 'regressed']);
    expect(summary.progressedCount).toBe(1);
  });

  it('leaves without a result an exercise the caller gives no previous entry for', () => {
    const { summary } = summarizeAgainst(squat(aSet({ weightKg: 50, reps: 8 })), [undefined], { previous: null, comparable: null });
    expect(summary.exercises[0]!.result).toBeNull();
    expect(summary.exercises[0]!.sets[0]!.change).toBeNull();
  });

  it('takes the volumes it is given, rounded to 2 decimals, and null without a previous one', () => {
    const current = squat(aSet({ weightKg: 10.005, reps: 3 }));
    const both = summarizeAgainst(current, [undefined], { previous: 20, comparable: 30.456 }).summary;
    expect(both.previousVolumeKg).toBe(20);
    expect(both.volumeDiffKg).toBe(10.46);
    const none = summarizeAgainst(current, [undefined], { previous: null, comparable: null }).summary;
    expect(none.previousVolumeKg).toBeNull();
    expect(none.volumeDiffKg).toBeNull();
  });

  it('still counts every done set of the day for the totals, and gives the times', () => {
    const current = squat(
      aSet({ weightKg: 10, reps: 10, doneAt: '2026-12-09T17:00:00.000Z' }),
      aSet({ weightKg: 10, reps: 10, type: 'drop', doneAt: '2026-12-09T17:30:00.000Z' }),
      aSet({ weightKg: 99, reps: 99, done: false }),
    );
    const result = summarizeAgainst(current, [undefined], { previous: null, comparable: null });
    expect(result.summary).toMatchObject({ setCount: 2, volumeKg: 200, durationMinutes: 30 });
    expect(result.startedAt).toBe('2026-12-09T17:00:00.000Z');
    expect(result.finishedAt).toBe('2026-12-09T17:30:00.000Z');
  });

  it('is what summarizeWorkout does for a patient', () => {
    const current = squat(aSet({ weightKg: 50, reps: 8 }));
    const previous = squat(aSet({ weightKg: 40, reps: 8 }));
    const viaPatient = summarize(current, previous);
    const viaCore = summarizeAgainst(current, [previous.exercises[0]], { previous: 320, comparable: 400 });
    expect(viaCore).toEqual(viaPatient);
  });
});

describe('summarizeOwnerWorkout: each exercise against the last time she did that same exercise', () => {
  const ROW = 'd'.repeat(24);
  const entry = (exerciseId: string, sets: StoredWorkoutSet[], extra = false) => ({
    id: nextId(),
    exerciseId,
    nameSnapshot: 'Ejercicio',
    measure: 'reps_weight' as const,
    extra,
    sets,
  });
  const session = (...exercises: ReturnType<typeof entry>[]): StoredOwnerContent => ({ sessionTitle: 'Empuje', exercises });
  const before = (exerciseId: string, ...sets: StoredWorkoutSet[]): StoredWorkoutExercise => ({ id: nextId(), exerciseId, nameSnapshot: 'Ejercicio', measure: 'reps_weight', sets });

  it('compares each exercise with its own previous entry, which can come from different logs', () => {
    const today = session(entry(SQUAT, [aSet({ weightKg: 50, reps: 8 })]), entry(PRESS, [aSet({ weightKg: 30, reps: 8 })]));
    const { summary } = summarizeOwnerWorkout(today, [before(SQUAT, aSet({ weightKg: 40, reps: 8 })), before(PRESS, aSet({ weightKg: 35, reps: 8 }))]);
    expect(summary.exercises.map((exercise) => exercise.result)).toEqual(['progressed', 'regressed']);
    expect(summary.progressedCount).toBe(1);
  });

  it('gives an extra exercise no result and no changes, and ignores a previous entry handed to it', () => {
    const today = session(entry(ROW, [aSet({ weightKg: 99, reps: 9 })], true));
    const { summary } = summarizeOwnerWorkout(today, [before(ROW, aSet({ weightKg: 10, reps: 1 }))]);
    expect(summary.exercises[0]!.result).toBeNull();
    expect(summary.exercises[0]!.sets[0]).toEqual({ setId: today.exercises[0]!.sets[0]!.id, change: null, previous: null });
    expect(summary.previousVolumeKg).toBeNull();
  });

  it('works the volume difference only over the exercises that had a previous entry', () => {
    const today = session(entry(SQUAT, [aSet({ weightKg: 50, reps: 8 })]), entry(ROW, [aSet({ weightKg: 20, reps: 10 })], true));
    const { summary } = summarizeOwnerWorkout(today, [before(SQUAT, aSet({ weightKg: 40, reps: 8 })), undefined]);
    expect(summary.previousVolumeKg).toBe(320);
    expect(summary.volumeDiffKg).toBe(80);
    // The totals of the day still count the extra exercise.
    expect(summary.volumeKg).toBe(600);
    expect(summary.setCount).toBe(2);
  });

  it('does not count as a previous time an entry where she did no set', () => {
    // Press twice in the routine: last time only the second one was done.
    const today = session(entry(PRESS, [aSet({ weightKg: 40, reps: 10 })]), entry(PRESS, [aSet({ weightKg: 40, reps: 10 })]));
    const { summary } = summarizeOwnerWorkout(today, [
      before(PRESS, aSet({ weightKg: 40, reps: 10, done: false })),
      before(PRESS, aSet({ weightKg: 40, reps: 10 })),
    ]);
    expect(summary.exercises.map((exercise) => exercise.result)).toEqual([null, 'same']);
    expect(summary.previousVolumeKg).toBe(400);
    expect(summary.volumeDiffKg).toBe(0);
  });

  it('has no previous volume and no difference when nothing found its previous entry', () => {
    const today = session(entry(SQUAT, [aSet({ weightKg: 50, reps: 8 })]));
    const { summary } = summarizeOwnerWorkout(today, [undefined]);
    expect(summary.previousVolumeKg).toBeNull();
    expect(summary.volumeDiffKg).toBeNull();
    expect(summary.volumeKg).toBe(400);
    expect(summary.exercises[0]!.result).toBeNull();
  });

  it('does not let an extra exercise change the result of the others', () => {
    const plain = session(entry(SQUAT, [aSet({ weightKg: 50, reps: 8 })]));
    const withExtra = session(entry(SQUAT, [aSet({ weightKg: 50, reps: 8 })]), entry(ROW, [aSet({ weightKg: 1, reps: 1 })], true));
    const previous = before(SQUAT, aSet({ weightKg: 40, reps: 8 }));
    expect(summarizeOwnerWorkout(withExtra, [previous, undefined]).summary.exercises[0]!.result).toBe(
      summarizeOwnerWorkout(plain, [previous]).summary.exercises[0]!.result,
    );
  });

  it('compares set by set like a patient log: warm-up and drop sets stay out, an extra set is marked', () => {
    const today = session(
      entry(SQUAT, [aSet({ type: 'warmup', weightKg: 10, reps: 15 }), aSet({ weightKg: 50, reps: 8 }), aSet({ weightKg: 50, reps: 8, extra: true })]),
    );
    const previous = before(SQUAT, aSet({ type: 'warmup', weightKg: 20, reps: 15 }), aSet({ weightKg: 40, reps: 8 }));
    expect(summarizeOwnerWorkout(today, [previous]).summary.exercises[0]!.sets.map((set) => set.change)).toEqual([null, 'up', 'extra']);
  });

  it('takes the times from the ticks of the whole session, extra exercises included', () => {
    const today = session(
      entry(SQUAT, [aSet({ doneAt: '2026-12-09T17:00:00.000Z' })]),
      entry(ROW, [aSet({ doneAt: '2026-12-09T17:45:00.000Z' })], true),
    );
    const result = summarizeOwnerWorkout(today, [undefined, undefined]);
    expect(result.startedAt).toBe('2026-12-09T17:00:00.000Z');
    expect(result.finishedAt).toBe('2026-12-09T17:45:00.000Z');
    expect(result.summary.durationMinutes).toBe(45);
  });
});

describe('summarizeWorkout: each exercise against its own last time', () => {
  const press = (weightKg: number) => log([{ exerciseId: PRESS, sets: [aSet({ weightKg, reps: 10 })] }]);

  it('takes the volume difference only from the exercises that had a last time', () => {
    const today = log([
      { exerciseId: SQUAT, sets: [aSet({ weightKg: 50, reps: 10 })] },
      { exerciseId: PRESS, sets: [aSet({ weightKg: 30, reps: 10 })] },
    ]);
    const { summary } = summarizeWorkout(today, [undefined, press(20).exercises[0]]);
    expect([summary.volumeKg, summary.previousVolumeKg, summary.volumeDiffKg]).toEqual([800, 200, 100]);
    expect(summary.exercises.map((exercise) => exercise.result)).toEqual([null, 'progressed']);
  });

  it('does not take an entry with no set done as a time', () => {
    const undone = log([{ exerciseId: PRESS, sets: [aSet({ done: false, weightKg: 90, reps: 1 })] }]);
    const { summary } = summarizeWorkout(press(20), [undone.exercises[0]]);
    expect([summary.previousVolumeKg, summary.volumeDiffKg, summary.exercises[0]!.result]).toEqual([null, null, null]);
  });
});

describe('summarizeTraining', () => {
  // Oldest first, each one compared with the given previous log.
  const session = (content: StoredWorkoutContent, previous: StoredWorkoutContent | null = null) => ({
    content,
    summary: summarize(content, previous).summary,
  });
  const lift = (exerciseId: string, weightKg: number) => log([{ exerciseId, sets: [aSet({ weightKg, reps: 10 })] }]);
  const plank = (...sets: StoredWorkoutSet[]) => log([{ measure: 'time', sets }]);
  const inARow = (...logs: StoredWorkoutContent[]) => logs.map((content, index) => session(content, logs[index - 1] ?? null));

  it('counts each exercise once, by the result of its last comparison', () => {
    const squats = inARow(lift(SQUAT, 40), lift(SQUAT, 40), lift(SQUAT, 40), lift(SQUAT, 45));
    const presses = inARow(lift(PRESS, 20), lift(PRESS, 25), lift(PRESS, 25));
    expect(summarizeTraining([...squats, ...presses])).toEqual({
      workouts: 7,
      exercisesProgressed: 1,
      exercisesCompared: 2,
      volumeKg: 2350,
      timeMinutes: 0,
    });
  });

  it('keeps the comparison before when the last time had no result', () => {
    const sessions = [...inARow(lift(SQUAT, 40), lift(SQUAT, 45)), session(lift(SQUAT, 50))];
    expect(summarizeTraining(sessions)).toMatchObject({ exercisesProgressed: 1, exercisesCompared: 1 });
  });

  it('leaves out of the "of N" an exercise that was never compared', () => {
    expect(summarizeTraining([session(lift(SQUAT, 40))])).toMatchObject({ exercisesProgressed: 0, exercisesCompared: 0 });
  });

  it('does not count a log with no set done as a workout', () => {
    const empty = squat(aSet({ done: false, weightKg: 40, reps: 10 }));
    expect(summarizeTraining([session(empty)])).toEqual({ workouts: 0, exercisesProgressed: 0, exercisesCompared: 0, volumeKg: 0, timeMinutes: 0 });
  });

  it('adds the weight of every type of set, without float noise', () => {
    const types: SetType[] = ['warmup', 'working', 'drop'];
    const content = squat(...types.map((type) => aSet({ type, weightKg: 0.1, reps: 1 })));
    expect(summarizeTraining([session(content), session(content)]).volumeKg).toBe(0.6);
  });

  it('adds the minutes of every workout in "Mi resumen"', () => {
    const one = plank(aSet({ durationSeconds: 120 }));
    const total = summarizeTraining([session(one), session(one)]);
    expect(total).toMatchObject({ timeMinutes: 4, volumeKg: 0, workouts: 2 });
  });
});

describe('time exercises', () => {
  const plank = (...sets: StoredWorkoutSet[]) => log([{ measure: 'time', sets }]);

  it('adds no volume and sums its minutes apart, only of the sets she did', () => {
    const content = log([
      { sets: [aSet({ reps: 10, weightKg: 40 })] },
      { exerciseId: 'p'.repeat(24), measure: 'time', sets: [aSet({ durationSeconds: 90 }), aSet({ durationSeconds: 45 }), aSet({ done: false, durationSeconds: 600 })] },
    ]);
    const { summary } = summarize(content, null);
    expect(summary).toMatchObject({ volumeKg: 400, timeMinutes: 2.3, setCount: 3 });
  });

  it('compares a time set by its duration, then the RER', () => {
    const { summary } = summarize(plank(aSet({ durationSeconds: 60, rir: 2 })), plank(aSet({ durationSeconds: 45, rir: 2 })));
    expect(summary.exercises[0]).toMatchObject({ result: 'progressed', sets: [{ change: 'up', previous: { durationSeconds: 45, rir: 2 } }] });
  });
});
