import type { ExerciseMeasure, SetType, WorkoutExercise, WorkoutSet } from '@app/shared';
import { WORKOUT_MAX_DURATION_SECONDS, WORKOUT_MAX_RIR } from '../config/workoutLog';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

type WorkoutLogCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

const DECRYPT_FAILED_MESSAGE = 'No pudimos abrir este registro. Intenta de nuevo y, si sigue igual, avisa a soporte.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const SET_TYPES: readonly SetType[] = ['warmup', 'working', 'failure', 'drop'];

// What is encrypted: the public set plus the time of its tick. doneAt never leaves the API: the log exposes only the
// first and the last one, as startedAt and finishedAt.
type StoredWorkoutSet = WorkoutSet & { doneAt?: string };
type StoredWorkoutExercise = Omit<WorkoutExercise, 'sets'> & { sets: StoredWorkoutSet[] };
type StoredWorkoutContent = { sessionTitle: string; exercises: StoredWorkoutExercise[] };

const isOptional = (value: unknown, check: (value: unknown) => boolean): boolean => value === undefined || check(value);
const isBoolean = (value: unknown): boolean => typeof value === 'boolean';
const isTimestamp = (value: unknown): boolean => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isRir = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= WORKOUT_MAX_RIR;
const isSetType = (value: unknown): boolean => SET_TYPES.includes(value as SetType);
const isMeasure = (value: unknown): boolean => value === 'reps_weight' || value === 'time';
const isDuration = (value: unknown): boolean =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= WORKOUT_MAX_DURATION_SECONDS;

// A present field must be valid; an absent one is allowed, because logs saved before B10c-2 do not have it.
const isStoredSet = (set: unknown): boolean =>
  isRecord(set) &&
  typeof set.id === 'string' &&
  isOptional(set.type, isSetType) &&
  isOptional(set.extra, isBoolean) &&
  isOptional(set.done, isBoolean) &&
  isOptional(set.rir, isRir) &&
  isOptional(set.durationSeconds, isDuration) &&
  isOptional(set.doneAt, isTimestamp);

// Defends against a payload that decrypts fine but has the wrong shape (bad data, or a future bug).
const hasWorkoutShape = (value: unknown): value is { sessionTitle: string; exercises: Record<string, unknown>[] } =>
  isRecord(value) &&
  typeof value.sessionTitle === 'string' &&
  Array.isArray(value.exercises) &&
  value.exercises.every(
    (exercise) =>
      isRecord(exercise) &&
      typeof exercise.id === 'string' &&
      typeof exercise.exerciseId === 'string' &&
      typeof exercise.nameSnapshot === 'string' &&
      isOptional(exercise.measure, isMeasure) &&
      Array.isArray(exercise.sets) &&
      exercise.sets.every(isStoredSet),
  );

// Fills what a log saved before B10c-2 lacks. Before B10c-1 there were no types, so a stored set is a working one; and
// a stored set was a set she did, so it is done. A missing doneAt stays missing: no time is made up.
const normalizeSet = (set: Record<string, unknown>): StoredWorkoutSet =>
  ({ ...set, type: set.type ?? 'working', extra: set.extra ?? false, done: set.done ?? true }) as StoredWorkoutSet;

const normalizeWorkoutContent = (value: { sessionTitle: string; exercises: Record<string, unknown>[] }): StoredWorkoutContent =>
  ({
    ...value,
    exercises: value.exercises.map((exercise) => ({
      ...exercise,
      // Logs saved before the measure existed were all reps and weight.
      measure: (exercise.measure ?? 'reps_weight') as ExerciseMeasure,
      sets: (exercise.sets as Record<string, unknown>[]).map(normalizeSet),
    })),
  }) as StoredWorkoutContent;

// Binds the ciphertext to its log, so it cannot be copied to another record.
const dataAad = (logId: string): string => `workout_log:${logId}:data`;

const createWorkoutLogCodec = ({ cipher, logger }: WorkoutLogCodecDeps) => {
  const encrypt = (logId: string, content: StoredWorkoutContent): string => cipher.encrypt(JSON.stringify(content), dataAad(logId));

  const decrypt = (logId: string, payload: string): StoredWorkoutContent => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, dataAad(logId)));
      if (hasWorkoutShape(parsed)) return normalizeWorkoutContent(parsed);
    } catch {
      // Falls through to the generic failure below.
    }
    // Only the id: the error message and the payload could leak clinical data.
    logger.error({ workoutLogId: logId }, 'Workout log could not be decrypted');
    throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
  };

  return { encrypt, decrypt };
};

type WorkoutLogCodec = ReturnType<typeof createWorkoutLogCodec>;

export { createWorkoutLogCodec, DECRYPT_FAILED_MESSAGE, hasWorkoutShape, isRecord, normalizeWorkoutContent };
export type { StoredWorkoutContent, StoredWorkoutExercise, StoredWorkoutSet, WorkoutLogCodec };
