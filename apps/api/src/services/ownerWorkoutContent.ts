import type { ExerciseMeasure, OwnerWorkoutExercise, OwnerWorkoutSet, RoutineExercise, SetType } from '@app/shared';
import { AppError } from '../utils/AppError';
import type { StoredOwnerContent, StoredOwnerExercise } from './ownerWorkoutLogCodec';
import { UNKNOWN_ENTRY_MESSAGE, createClaims, mergeSetList, newEntryId, optional, withText } from './workoutContent';
import type { PatientSetInput } from './workoutContent';
import type { StoredWorkoutSet } from './workoutLogCodec';

// What she may send for a set: the tick, the numbers, a note and, for a set she adds, its type. A set that exists keeps
// its type; extra and the time of the tick are the server's.
type OwnerSetInput = PatientSetInput & { type?: SetType };
type OwnerExerciseInput = { id?: string; exerciseId: string; note?: string; sets: OwnerSetInput[] };
type MergeOwnerContext = {
  // The exercises of her routine for the day, as the routine has them now.
  routine: readonly RoutineExercise[];
  // Library names of the exercises that are not in the routine or in the log yet, by exercise id.
  names: ReadonlyMap<string, string>;
  // Library measure of those same exercises; one that is not there reads as reps_weight.
  measures: ReadonlyMap<string, ExerciseMeasure>;
  stored: StoredOwnerExercise[];
  // null unless the log is being saved on its own day: a correction made later does not make up a time for a tick.
  stampAt: string | null;
};

const UNKNOWN_EXERCISE_MESSAGE = 'Ese ejercicio ya no existe en tu biblioteca.';

type RoutineSlot = { nameSnapshot: string; measure: ExerciseMeasure; types: SetType[] };

// The n-th time an exercise appears in her routine is paired with the n-th time it appears in the log.
const createRoutineSlots = (routine: readonly RoutineExercise[]) => {
  const slots = new Map<string, RoutineSlot[]>();
  for (const exercise of routine) {
    const list = slots.get(exercise.exerciseId) ?? [];
    list.push({ nameSnapshot: exercise.nameSnapshot, measure: exercise.measure, types: exercise.series.map((set) => set.type) });
    slots.set(exercise.exerciseId, list);
  }
  const taken = new Map<string, number>();
  return (exerciseId: string): RoutineSlot | undefined => {
    const used = taken.get(exerciseId) ?? 0;
    const slot = slots.get(exerciseId)?.[used];
    if (slot) taken.set(exerciseId, used + 1);
    return slot;
  };
};

// Every set of an exercise she added for the day is hers: the type she picked, and none of them is "extra" (extra
// marks a set beyond what the routine asks for, and this exercise has no routine).
const ownSlot = (_position: number, input: OwnerSetInput) => ({ type: input.type ?? 'working', extra: false });

const slotsOf = (types: readonly SetType[]) => (position: number, input: OwnerSetInput) =>
  position < types.length ? { type: types[position] as SetType, extra: false } : { type: input.type ?? 'working', extra: true };

// Her new version of one session. An exercise of the routine takes its name and the types of its sets from the
// routine; one that is not in the routine is an extra exercise, named from the library.
const mergeOwnerExercises = (input: OwnerExerciseInput[], { routine, names, measures, stored, stampAt }: MergeOwnerContext): StoredOwnerExercise[] => {
  const claims = createClaims(stored);
  const nextSlot = createRoutineSlots(routine);
  return input.map((exercise) => {
    const previous = claims.claim(exercise.id);
    if (previous && previous.exerciseId !== exercise.exerciseId) throw new AppError(UNKNOWN_ENTRY_MESSAGE, 400);
    // An exercise logged as extra stays extra; any other one looks for its place in the routine.
    const fromRoutine = previous?.extra ? undefined : nextSlot(exercise.exerciseId);
    const isExtra = previous ? previous.extra : fromRoutine === undefined;
    const nameSnapshot = previous?.nameSnapshot ?? fromRoutine?.nameSnapshot ?? names.get(exercise.exerciseId);
    if (nameSnapshot === undefined) throw new AppError(UNKNOWN_EXERCISE_MESSAGE, 400);
    // The measure it was logged with, then the routine's, then the library's.
    const measure = previous?.measure ?? fromRoutine?.measure ?? measures.get(exercise.exerciseId) ?? 'reps_weight';
    // If the routine no longer has the exercise, the sets already logged speak.
    const types = fromRoutine?.types ?? previous?.sets.filter((set) => !set.extra).map((set) => set.type) ?? [];
    const base: StoredOwnerExercise = {
      id: previous?.id ?? newEntryId(),
      exerciseId: exercise.exerciseId,
      nameSnapshot,
      measure,
      extra: isExtra,
      sets: mergeSetList(exercise.sets, previous?.sets ?? [], isExtra ? ownSlot : slotsOf(types), measure, stampAt),
    };
    return withText(base, 'note', exercise.note);
  });
};

// The exercises of her routine she did at least one set of, once each. They are kept in the open, next to the log, so
// the last time she did an exercise can be found without opening every log she ever saved. An extra exercise is left
// out: it is nobody's previous time.
const doneExerciseIds = (exercises: readonly StoredOwnerExercise[]): string[] => [
  ...new Set(exercises.filter((exercise) => !exercise.extra && exercise.sets.some((set) => set.done)).map((exercise) => exercise.exerciseId)),
];

const publicSet = (set: StoredWorkoutSet): OwnerWorkoutSet => ({
  id: set.id,
  type: set.type,
  extra: set.extra,
  done: set.done,
  ...optional('reps', set.reps),
  ...optional('weightKg', set.weightKg),
  ...optional('durationSeconds', set.durationSeconds),
  ...optional('rir', set.rir),
  ...optional('note', set.note),
});

// What leaves the API, field by field: not the time of each tick (the log shows the first and the last) and not
// anything else a stored blob might carry.
const publicOwnerContent = (content: StoredOwnerContent): { sessionTitle: string; exercises: OwnerWorkoutExercise[] } => ({
  sessionTitle: content.sessionTitle,
  exercises: content.exercises.map((exercise) => ({
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    nameSnapshot: exercise.nameSnapshot,
    measure: exercise.measure,
    extra: exercise.extra,
    sets: exercise.sets.map(publicSet),
    ...optional('note', exercise.note),
  })),
});

export { doneExerciseIds, mergeOwnerExercises, publicOwnerContent };
export type { MergeOwnerContext, OwnerExerciseInput, OwnerSetInput };
