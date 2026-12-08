import type { WorkoutContent, WorkoutExercise, WorkoutSet } from '@app/shared';
import { AppError } from '../utils/AppError';

// What a patient may send: no names and no comments of hers.
type PatientSetInput = { reps?: number; weightKg?: number; note?: string };
type PatientExerciseInput = { exerciseId: string; note?: string; sets: PatientSetInput[] };
type CommentInput = { exerciseIndex: number; setIndex: number | null; coachComment: string };

const UNKNOWN_EXERCISE_MESSAGE = 'Ese ejercicio no está en la rutina de ese día.';
const COMMENTED_REMOVED_MESSAGE = 'No puedes quitar una serie o un ejercicio que tu nutrióloga ya comentó.';
const BAD_TARGET_MESSAGE = 'Ese comentario apunta a un ejercicio o una serie que no existe.';

const withText = <T extends object, K extends string>(target: T, key: K, text: string | undefined): T & Partial<Record<K, string>> =>
  text ? { ...target, [key]: text } : target;

const hasComment = (exercise: WorkoutExercise): boolean =>
  Boolean(exercise.coachComment) || exercise.sets.some((set) => Boolean(set.coachComment));

// "Second time the squat appears" identifies the same entry even if the other exercises changed.
const keysOf = (exercises: ReadonlyArray<{ exerciseId: string }>): string[] => {
  const seen = new Map<string, number>();
  return exercises.map(({ exerciseId }) => {
    const times = seen.get(exerciseId) ?? 0;
    seen.set(exerciseId, times + 1);
    return `${exerciseId}:${times}`;
  });
};

const buildSet = (input: PatientSetInput, previous?: WorkoutSet): WorkoutSet => {
  const set: WorkoutSet = {
    ...(input.reps === undefined ? {} : { reps: input.reps }),
    ...(input.weightKg === undefined ? {} : { weightKg: input.weightKg }),
  };
  return withText(withText(set, 'note', input.note), 'coachComment', previous?.coachComment);
};

// The patient's new version of the day, keeping every comment of hers where it was.
const mergePatientExercises = (
  input: PatientExerciseInput[],
  names: ReadonlyMap<string, string>,
  stored: WorkoutExercise[],
): WorkoutExercise[] => {
  const storedKeys = keysOf(stored);
  const previousByKey = new Map(stored.map((exercise, index) => [storedKeys[index] as string, exercise]));
  const inputKeys = keysOf(input);
  const merged = input.map((exercise, index) => {
    const nameSnapshot = names.get(exercise.exerciseId);
    if (nameSnapshot === undefined) throw new AppError(UNKNOWN_EXERCISE_MESSAGE, 400);
    const previous = previousByKey.get(inputKeys[index] as string);
    if (previous?.sets.slice(exercise.sets.length).some((set) => set.coachComment)) {
      throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
    }
    const base = {
      exerciseId: exercise.exerciseId,
      nameSnapshot,
      sets: exercise.sets.map((set, position) => buildSet(set, previous?.sets[position])),
    };
    return withText(withText(base, 'note', exercise.note), 'coachComment', previous?.coachComment);
  });
  const kept = new Set(inputKeys);
  if (stored.some((exercise, index) => hasComment(exercise) && !kept.has(storedKeys[index] as string))) {
    throw new AppError(COMMENTED_REMOVED_MESSAGE, 400);
  }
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
