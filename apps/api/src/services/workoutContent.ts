import type { WorkoutContent, WorkoutExercise, WorkoutSet } from '@app/shared';
import { WORKOUT_ENTRY_ID_BYTES } from '../config/workoutLog';
import { AppError } from '../utils/AppError';
import { generateToken } from '../utils/tokenHash';

// What a patient may send: no names and no comments of hers. The id says which stored set or entry it corrects;
// without one it is a new one.
type PatientSetInput = { id?: string; reps?: number; weightKg?: number; note?: string };
type PatientExerciseInput = { id?: string; exerciseId: string; note?: string; sets: PatientSetInput[] };
type CommentInput = { exerciseIndex: number; setIndex: number | null; coachComment: string };

const UNKNOWN_EXERCISE_MESSAGE = 'Ese ejercicio no está en la rutina de ese día.';
const UNKNOWN_ENTRY_MESSAGE = 'No pudimos reconocer una de tus series; recarga e intenta de nuevo.';
const COMMENTED_REMOVED_MESSAGE = 'No puedes quitar una serie o un ejercicio que tu nutrióloga ya comentó.';
const BAD_TARGET_MESSAGE = 'Ese comentario apunta a un ejercicio o una serie que no existe.';

const newEntryId = (): string => generateToken(WORKOUT_ENTRY_ID_BYTES);

const withText = <T extends object, K extends string>(target: T, key: K, text: string | undefined): T & Partial<Record<K, string>> =>
  text ? { ...target, [key]: text } : target;

const hasComment = (exercise: WorkoutExercise): boolean =>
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

const buildSet = (input: PatientSetInput, previous?: WorkoutSet): WorkoutSet => {
  const set: WorkoutSet = {
    id: previous?.id ?? newEntryId(),
    ...(input.reps === undefined ? {} : { reps: input.reps }),
    ...(input.weightKg === undefined ? {} : { weightKg: input.weightKg }),
  };
  return withText(withText(set, 'note', input.note), 'coachComment', previous?.coachComment);
};

const mergeSets = (input: PatientSetInput[], stored: WorkoutSet[]): WorkoutSet[] => {
  const claims = createClaims(stored);
  const merged = input.map((set) => buildSet(set, claims.claim(set.id)));
  if (claims.removed().some((set) => set.coachComment)) throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
  return merged;
};

// The patient's new version of the day. Every comment of hers stays on the set or entry she wrote it on.
const mergePatientExercises = (
  input: PatientExerciseInput[],
  names: ReadonlyMap<string, string>,
  stored: WorkoutExercise[],
): WorkoutExercise[] => {
  const claims = createClaims(stored);
  const merged = input.map((exercise) => {
    const nameSnapshot = names.get(exercise.exerciseId);
    if (nameSnapshot === undefined) throw new AppError(UNKNOWN_EXERCISE_MESSAGE, 400);
    const previous = claims.claim(exercise.id);
    if (previous && previous.exerciseId !== exercise.exerciseId) throw new AppError(UNKNOWN_ENTRY_MESSAGE, 400);
    const base = {
      id: previous?.id ?? newEntryId(),
      exerciseId: exercise.exerciseId,
      nameSnapshot,
      sets: mergeSets(exercise.sets, previous?.sets ?? []),
    };
    return withText(withText(base, 'note', exercise.note), 'coachComment', previous?.coachComment);
  });
  if (claims.removed().some(hasComment)) throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
  return merged;
};

// An empty text removes the comment.
const applyComments = (content: WorkoutContent, comments: CommentInput[]): WorkoutContent => {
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

export { applyComments, mergePatientExercises };
export type { CommentInput, PatientExerciseInput };
