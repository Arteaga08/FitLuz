import type { ExerciseMeasure, SetType, WorkoutContent } from '@app/shared';
import { WORKOUT_ENTRY_ID_BYTES } from '../config/workoutLog';
import { AppError } from '../utils/AppError';
import { generateToken } from '../utils/tokenHash';
import type { StoredWorkoutContent, StoredWorkoutExercise, StoredWorkoutSet } from './workoutLogCodec';

// What a patient may send: no names, no comments of hers, and no type: the plan decides that. The id says which stored
// set or entry it corrects; without one it is a new one.
type PatientSetInput = { id?: string; reps?: number; weightKg?: number; durationSeconds?: number; rir?: number; done?: boolean; note?: string };
type PatientExerciseInput = { id?: string; exerciseId: string; note?: string; sets: PatientSetInput[] };
// The types of the sets of the plan, by exercise, and the moment to stamp on a set that is ticked now. stampAt is null
// unless the log is being saved on its own day: a correction made later does not make up a time for a tick.
// measures: how each exercise of the session is measured, by exercise; one that is not there reads as reps_weight.
type MergeContext = {
  planTypes: ReadonlyMap<string, readonly SetType[]>;
  measures: ReadonlyMap<string, ExerciseMeasure>;
  stampAt: string | null;
};
type CommentInput = { exerciseIndex: number; setIndex: number | null; coachComment: string };

const UNKNOWN_EXERCISE_MESSAGE = 'Ese ejercicio no está en la rutina de ese día.';
const UNKNOWN_ENTRY_MESSAGE = 'No pudimos reconocer una de tus series; recarga e intenta de nuevo.';
const COMMENTED_REMOVED_MESSAGE = 'No puedes quitar una serie o un ejercicio que tu nutrióloga ya comentó.';
const TIME_ONLY_MESSAGE = 'En un ejercicio de tiempo se anota el tiempo, no repeticiones ni peso.';
const REPS_ONLY_MESSAGE = 'En un ejercicio de repeticiones se anotan repeticiones y peso, no tiempo.';
const BAD_TARGET_MESSAGE = 'Ese comentario apunta a un ejercicio o una serie que no existe.';

const newEntryId = (): string => generateToken(WORKOUT_ENTRY_ID_BYTES);

const withText = <T extends object, K extends string>(target: T, key: K, text: string | undefined): T & Partial<Record<K, string>> =>
  text ? { ...target, [key]: text } : target;

const hasComment = (exercise: StoredWorkoutExercise): boolean =>
  Boolean(exercise.coachComment) || exercise.sets.some((set) => Boolean(set.coachComment));

// Pairs what arrives with what is stored. Each stored id can be claimed once; what nobody claims was removed.
const createClaims = <T extends { id: string }>(stored: readonly T[]) => {
  const unclaimed = new Map(stored.map((item) => [item.id, item]));
  const claim = (id: string | undefined): T | undefined => {
    if (id === undefined) return undefined;
    const previous = unclaimed.get(id);
    if (!previous) throw new AppError(UNKNOWN_ENTRY_MESSAGE, 400);
    unclaimed.delete(id);
    return previous;
  };
  return { claim, removed: (): T[] => [...unclaimed.values()] };
};

// A set the plan does not have, because the patient did one more, is a working set marked extra.
const slotOf = (position: number, types: readonly SetType[]): { type: SetType; extra: boolean } =>
  position < types.length ? { type: types[position] as SetType, extra: false } : { type: 'working', extra: true };

// A set keeps the time of its tick while it stays ticked; un-ticking removes it, ticking again stamps a new one.
const tickTime = (done: boolean, previous: StoredWorkoutSet | undefined, stampAt: string | null): string | undefined => {
  if (!done) return undefined;
  if (previous?.done) return previous.doneAt;
  return stampAt ?? undefined;
};

// A time exercise takes a duration and RER, a reps_weight one takes reps and weight: never the other's numbers.
const assertMeasure = (measure: ExerciseMeasure, input: PatientSetInput): void => {
  if (measure === 'time' && (input.reps !== undefined || input.weightKg !== undefined)) throw new AppError(TIME_ONLY_MESSAGE, 400);
  if (measure === 'reps_weight' && input.durationSeconds !== undefined) throw new AppError(REPS_ONLY_MESSAGE, 400);
};

const buildSet = (
  input: PatientSetInput,
  previous: StoredWorkoutSet | undefined,
  slot: { type: SetType; extra: boolean },
  stampAt: string | null,
): StoredWorkoutSet => {
  const done = input.done ?? false;
  const doneAt = tickTime(done, previous, stampAt);
  const set: StoredWorkoutSet = {
    id: previous?.id ?? newEntryId(),
    type: previous?.type ?? slot.type,
    extra: previous?.extra ?? slot.extra,
    done,
    ...(doneAt === undefined ? {} : { doneAt }),
    ...(input.reps === undefined ? {} : { reps: input.reps }),
    ...(input.weightKg === undefined ? {} : { weightKg: input.weightKg }),
    ...(input.durationSeconds === undefined ? {} : { durationSeconds: input.durationSeconds }),
    ...(input.rir === undefined ? {} : { rir: input.rir }),
  };
  return withText(withText(set, 'note', input.note), 'coachComment', previous?.coachComment);
};

// The caller decides the type and the extra flag of a set that is new, from its position and what it sent. A set that
// already exists keeps its own.
type SlotFor<T> = (position: number, input: T) => { type: SetType; extra: boolean };

const mergeSetList = <T extends PatientSetInput>(
  input: T[],
  stored: StoredWorkoutSet[],
  slotFor: SlotFor<T>,
  measure: ExerciseMeasure,
  stampAt: string | null,
): StoredWorkoutSet[] => {
  const claims = createClaims(stored);
  input.forEach((set) => assertMeasure(measure, set));
  const merged = input.map((set, position) => buildSet(set, claims.claim(set.id), slotFor(position, set), stampAt));
  if (claims.removed().some((set) => set.coachComment)) throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
  return merged;
};

const mergeSets = (
  input: PatientSetInput[],
  stored: StoredWorkoutSet[],
  types: readonly SetType[],
  measure: ExerciseMeasure,
  stampAt: string | null,
): StoredWorkoutSet[] => mergeSetList(input, stored, (position) => slotOf(position, types), measure, stampAt);

// The patient's new version of the day. Every comment of hers stays on the set or entry she wrote it on.
const mergePatientExercises = (
  input: PatientExerciseInput[],
  names: ReadonlyMap<string, string>,
  stored: StoredWorkoutExercise[],
  { planTypes, measures, stampAt }: MergeContext,
): StoredWorkoutExercise[] => {
  const claims = createClaims(stored);
  const merged = input.map((exercise) => {
    const nameSnapshot = names.get(exercise.exerciseId);
    if (nameSnapshot === undefined) throw new AppError(UNKNOWN_EXERCISE_MESSAGE, 400);
    const previous = claims.claim(exercise.id);
    if (previous && previous.exerciseId !== exercise.exerciseId) throw new AppError(UNKNOWN_ENTRY_MESSAGE, 400);
    // What the log was first saved with wins over the plan of today.
    const measure = previous?.measure ?? measures.get(exercise.exerciseId) ?? 'reps_weight';
    const base = {
      id: previous?.id ?? newEntryId(),
      exerciseId: exercise.exerciseId,
      nameSnapshot,
      measure,
      sets: mergeSets(exercise.sets, previous?.sets ?? [], planTypes.get(exercise.exerciseId) ?? [], measure, stampAt),
    };
    return withText(withText(base, 'note', exercise.note), 'coachComment', previous?.coachComment);
  });
  if (claims.removed().some(hasComment)) throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
  return merged;
};

// An empty text removes the comment.
const applyComments = (content: StoredWorkoutContent, comments: CommentInput[]): StoredWorkoutContent => {
  const next = structuredClone(content);
  for (const { exerciseIndex, setIndex, coachComment } of comments) {
    const exercise = next.exercises[exerciseIndex];
    const target = setIndex === null ? exercise : exercise?.sets[setIndex];
    if (!target) throw new AppError(BAD_TARGET_MESSAGE, 400);
    if (coachComment) target.coachComment = coachComment;
    else delete target.coachComment;
  }
  return next;
};

const optional = <K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> =>
  value === undefined ? {} : ({ [key]: value } as Record<K, V>);

// What leaves the API, field by field: the time of each tick stays inside (the log shows only the first and the last,
// as startedAt and finishedAt) and so does anything else a stored blob might carry.
const publicContent = (content: StoredWorkoutContent): WorkoutContent => ({
  sessionTitle: content.sessionTitle,
  exercises: content.exercises.map((exercise) => ({
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    nameSnapshot: exercise.nameSnapshot,
    measure: exercise.measure,
    sets: exercise.sets.map((set) => ({
      id: set.id,
      type: set.type,
      extra: set.extra,
      done: set.done,
      ...optional('reps', set.reps),
      ...optional('weightKg', set.weightKg),
      ...optional('durationSeconds', set.durationSeconds),
      ...optional('rir', set.rir),
      ...optional('note', set.note),
      ...optional('coachComment', set.coachComment),
    })),
    ...optional('note', exercise.note),
    ...optional('coachComment', exercise.coachComment),
  })),
});

export { UNKNOWN_ENTRY_MESSAGE, applyComments, createClaims, mergePatientExercises, mergeSetList, newEntryId, optional, publicContent, withText };
export type { CommentInput, MergeContext, PatientExerciseInput, PatientSetInput, SlotFor };
