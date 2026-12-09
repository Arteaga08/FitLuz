import type { ExerciseProgress, ExerciseResult, PreviousSet, SetChange, SetProgress, WorkoutSummary } from '@app/shared';
import type { StoredWorkoutContent, StoredWorkoutExercise, StoredWorkoutSet } from './workoutLogCodec';

// Everything here is computed on every read from the logs themselves; none of it is stored. The same functions serve
// the patient's log and, later, the owner's own notebook.

const MS_PER_MINUTE = 60_000;

type Measures = PreviousSet;
type WorkoutTimes = { startedAt: string | null; finishedAt: string | null };

const round2 = (value: number): number => Math.round(value * 100) / 100;

// Warm-up and drop sets are done, and count for the totals, but they are not compared.
const isComparable = (set: StoredWorkoutSet): boolean => set.done && !set.extra && (set.type === 'working' || set.type === 'failure');

const measuresOf = ({ reps, weightKg, rir }: StoredWorkoutSet): PreviousSet => ({
  ...(reps === undefined ? {} : { reps }),
  ...(weightKg === undefined ? {} : { weightKg }),
  ...(rir === undefined ? {} : { rir }),
});

// The weight decides, then the reps, then the RER (more reps in reserve at the same load is an easier set). A criterion
// that either side lacks is skipped.
const compareSet = (current: Measures, previous: Measures): Exclude<SetChange, 'extra'> => {
  for (const key of ['weightKg', 'reps', 'rir'] as const) {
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

// Reps times kilos of every set she did, whatever its type. A missing number counts as 0.
const volumeOf = (content: StoredWorkoutContent): number =>
  round2(
    content.exercises.reduce(
      (total, exercise) => total + exercise.sets.reduce((sum, set) => sum + (set.done ? (set.reps ?? 0) * (set.weightKg ?? 0) : 0), 0),
      0,
    ),
  );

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

const summarizeWorkout = (
  current: StoredWorkoutContent,
  previous: StoredWorkoutContent | null,
): WorkoutTimes & { summary: WorkoutSummary } => {
  const times = workoutTimes(current);
  const exercises = current.exercises.map((exercise, index) =>
    exerciseProgress(exercise, previous ? pairedEntry(previous.exercises, current.exercises, index) : undefined),
  );
  const previousVolumeKg = previous ? volumeOf(previous) : null;
  const volumeKg = volumeOf(current);
  return {
    ...times,
    summary: {
      setCount: doneSets(current).length,
      volumeKg,
      previousVolumeKg,
      volumeDiffKg: previousVolumeKg === null ? null : round2(volumeKg - previousVolumeKg),
      progressedCount: exercises.filter((exercise) => exercise.result === 'progressed').length,
      durationMinutes: minutesBetween(times),
      exercises,
    },
  };
};

export { compareSet, summarizeWorkout, workoutTimes };
export type { WorkoutTimes };
