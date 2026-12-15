import type { ExerciseProgress, ExerciseResult, PreviousSet, SetChange, SetProgress, WorkoutSummary } from '@app/shared';
import type { StoredOwnerContent } from './ownerWorkoutLogCodec';
import type { StoredWorkoutContent, StoredWorkoutExercise, StoredWorkoutSet } from './workoutLogCodec';

// Everything here is computed on every read from the logs themselves; none of it is stored. The same functions serve
// the patient's log and, later, the owner's own notebook.

const MS_PER_MINUTE = 60_000;

type Measures = PreviousSet;
type WorkoutTimes = { startedAt: string | null; finishedAt: string | null };

const round2 = (value: number): number => Math.round(value * 100) / 100;

// Warm-up and drop sets are done, and count for the totals, but they are not compared.
const isComparable = (set: StoredWorkoutSet): boolean => set.done && !set.extra && (set.type === 'working' || set.type === 'failure');

const measuresOf = ({ reps, weightKg, durationSeconds, rir }: StoredWorkoutSet): PreviousSet => ({
  ...(reps === undefined ? {} : { reps }),
  ...(weightKg === undefined ? {} : { weightKg }),
  ...(durationSeconds === undefined ? {} : { durationSeconds }),
  ...(rir === undefined ? {} : { rir }),
});

// The weight decides, then the reps, then the time (a time exercise has no weight or reps), then the RER (more reps in reserve at the same load is an easier set). A criterion
// that either side lacks is skipped.
const compareSet = (current: Measures, previous: Measures): Exclude<SetChange, 'extra'> => {
  for (const key of ['weightKg', 'reps', 'durationSeconds', 'rir'] as const) {
    const now = current[key];
    const before = previous[key];
    if (now !== undefined && before !== undefined && now !== before) return now > before ? 'up' : 'down';
  }
  return 'same';
};

const resultOf = (changes: readonly SetChange[]): ExerciseResult | null => {
  const compared = changes.filter((change) => change !== 'extra');
  if (compared.length === 0) return null;
  const up = compared.includes('up');
  const down = compared.includes('down');
  if (up && !down) return 'progressed';
  if (down && !up) return 'regressed';
  return 'same';
};

// The n-th entry of an exercise in one log is paired with the n-th entry of that exercise in the other, because the same
// exercise can appear twice in a session.
const pairedEntry = (
  previous: readonly StoredWorkoutExercise[],
  current: readonly StoredWorkoutExercise[],
  index: number,
): StoredWorkoutExercise | undefined => {
  const { exerciseId } = current[index] as StoredWorkoutExercise;
  const occurrence = current.slice(0, index + 1).filter((entry) => entry.exerciseId === exerciseId).length;
  return previous.filter((entry) => entry.exerciseId === exerciseId)[occurrence - 1];
};

const exerciseProgress = (
  current: StoredWorkoutExercise,
  previous: StoredWorkoutExercise | undefined,
): ExerciseProgress => {
  const candidates = previous?.sets.filter(isComparable) ?? [];
  let position = 0;
  const sets: SetProgress[] = current.sets.map((set) => {
    if (!previous || !set.done) return { setId: set.id, change: null, previous: null };
    if (set.extra) return { setId: set.id, change: 'extra', previous: null };
    if (!isComparable(set)) return { setId: set.id, change: null, previous: null };
    const paired = candidates[position++];
    if (!paired) return { setId: set.id, change: null, previous: null };
    return { setId: set.id, change: compareSet(measuresOf(set), measuresOf(paired)), previous: measuresOf(paired) };
  });
  const changes = sets.flatMap((set) => (set.change === null ? [] : [set.change]));
  return { entryId: current.id, result: previous ? resultOf(changes) : null, sets };
};

// Reps times kilos of every set she did, whatever its type. A missing number counts as 0. Time exercises add no volume.
const volumeOfExercises = (exercises: readonly StoredWorkoutExercise[]): number =>
  round2(
    exercises
      .filter((exercise) => exercise.measure !== 'time')
      .reduce(
        (total, exercise) => total + exercise.sets.reduce((sum, set) => sum + (set.done ? (set.reps ?? 0) * (set.weightKg ?? 0) : 0), 0),
        0,
      ),
  );

const volumeOf = (content: StoredWorkoutContent): number => volumeOfExercises(content.exercises);

const secondsOfSets = (exercise: StoredWorkoutExercise): number =>
  exercise.sets.reduce((sum, set) => sum + (set.done ? (set.durationSeconds ?? 0) : 0), 0);

// Minutes of the time exercises (the seconds of every set she did), with one decimal.
const timeMinutesOf = (content: StoredWorkoutContent): number => {
  const seconds = content.exercises.filter((exercise) => exercise.measure === 'time').reduce((total, exercise) => total + secondsOfSets(exercise), 0);
  return Math.round(seconds / 6) / 10;
};

const doneSets = (content: StoredWorkoutContent): StoredWorkoutSet[] => content.exercises.flatMap((exercise) => exercise.sets).filter((set) => set.done);

// The first and the last tick of the day. They come from the sets, so un-ticking one moves them by itself.
const workoutTimes = (content: StoredWorkoutContent): WorkoutTimes => {
  const times = doneSets(content)
    .flatMap((set) => (set.doneAt === undefined ? [] : [set.doneAt]))
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return { startedAt: times[0] ?? null, finishedAt: times.at(-1) ?? null };
};

const minutesBetween = ({ startedAt, finishedAt }: WorkoutTimes): number | null =>
  startedAt === null || finishedAt === null ? null : Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / MS_PER_MINUTE);

// previous and comparable are the volumes that "volumeDiffKg" is the difference of: only the exercises that had a
// previous entry, on both sides. previous is null when there is nothing to compare with.
type Volumes = { previous: number | null; comparable: number | null };

// previousEntries has one item per exercise of today's log, in the same order: the entry of that exercise to compare it
// with, or undefined when there is none.
const summarizeAgainst = (
  current: StoredWorkoutContent,
  previousEntries: readonly (StoredWorkoutExercise | undefined)[],
  volumes: Volumes,
): WorkoutTimes & { summary: WorkoutSummary } => {
  const times = workoutTimes(current);
  const exercises = current.exercises.map((exercise, index) => exerciseProgress(exercise, previousEntries[index]));
  return {
    ...times,
    summary: {
      setCount: doneSets(current).length,
      volumeKg: volumeOf(current),
      timeMinutes: timeMinutesOf(current),
      previousVolumeKg: volumes.previous,
      volumeDiffKg: volumes.previous === null ? null : round2((volumes.comparable ?? 0) - volumes.previous),
      progressedCount: exercises.filter((exercise) => exercise.result === 'progressed').length,
      durationMinutes: minutesBetween(times),
      exercises,
    },
  };
};

// Each exercise is compared with the last time that same exercise was done, wherever it was, so previousEntries (one per
// exercise of today, in order) can come from several logs. The volume difference only counts the exercises that were
// compared, on both sides.
const summarizeWorkout = (
  current: StoredWorkoutContent,
  previousEntries: readonly (StoredWorkoutExercise | undefined)[],
): WorkoutTimes & { summary: WorkoutSummary } => {
  // An entry with no set done is not a time the exercise was done (it can happen when it is twice in a session).
  const entries = current.exercises.map((_, index) => {
    const previous = previousEntries[index];
    return previous?.sets.some((set) => set.done) ? previous : undefined;
  });
  const compared = current.exercises.filter((_, index) => entries[index] !== undefined);
  const found = entries.filter((entry): entry is StoredWorkoutExercise => entry !== undefined);
  return summarizeAgainst(current, entries, {
    previous: found.length === 0 ? null : volumeOfExercises(found),
    comparable: volumeOfExercises(compared),
  });
};

// The owner's session adds one rule: an extra exercise has no previous time, so it is not compared.
const summarizeOwnerWorkout = (
  current: StoredOwnerContent,
  previousEntries: readonly (StoredWorkoutExercise | undefined)[],
): WorkoutTimes & { summary: WorkoutSummary } =>
  summarizeWorkout(
    current,
    current.exercises.map((exercise, index) => (exercise.extra ? undefined : previousEntries[index])),
  );

type TrainingSession = { content: StoredWorkoutContent; summary: WorkoutSummary };

// "Mi resumen". Sessions come oldest first. Each exercise counts once, by its last comparison among them: one without a
// result (nothing to compare with) leaves the one before standing.
const summarizeTraining = (sessions: readonly TrainingSession[]) => {
  const results = new Map<string, ExerciseProgress['result']>();
  for (const { content, summary } of sessions) {
    summary.exercises.forEach(({ result }, index) => {
      if (result !== null) results.set((content.exercises[index] as StoredWorkoutExercise).exerciseId, result);
    });
  }
  return {
    workouts: sessions.filter(({ summary }) => summary.setCount > 0).length,
    exercisesProgressed: [...results.values()].filter((result) => result === 'progressed').length,
    exercisesCompared: results.size,
    volumeKg: round2(sessions.reduce((total, { summary }) => total + summary.volumeKg, 0)),
    timeMinutes: Math.round(sessions.reduce((total, { summary }) => total + summary.timeMinutes, 0) * 10) / 10,
  };
};

export {
  compareSet,
  pairedEntry,
  summarizeAgainst,
  summarizeOwnerWorkout,
  summarizeTraining,
  summarizeWorkout,
  volumeOf,
  workoutTimes,
};
export type { Volumes, WorkoutTimes };
