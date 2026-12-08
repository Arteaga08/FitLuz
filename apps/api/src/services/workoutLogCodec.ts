import type { WorkoutContent } from '@app/shared';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

type WorkoutLogCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

const DECRYPT_FAILED_MESSAGE = 'No pudimos abrir este registro. Intenta de nuevo y, si sigue igual, avisa a soporte.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Defends against a payload that decrypts fine but has the wrong shape (bad data, or a future bug).
const isWorkoutContent = (value: unknown): value is WorkoutContent =>
  isRecord(value) &&
  typeof value.sessionTitle === 'string' &&
  Array.isArray(value.exercises) &&
  value.exercises.every(
    (exercise) =>
      isRecord(exercise) &&
      typeof exercise.id === 'string' &&
      typeof exercise.exerciseId === 'string' &&
      typeof exercise.nameSnapshot === 'string' &&
      Array.isArray(exercise.sets) &&
      exercise.sets.every((set) => isRecord(set) && typeof set.id === 'string'),
  );

// Binds the ciphertext to its log, so it cannot be copied to another record.
const dataAad = (logId: string): string => `workout_log:${logId}:data`;

const createWorkoutLogCodec = ({ cipher, logger }: WorkoutLogCodecDeps) => {
  const encrypt = (logId: string, content: WorkoutContent): string => cipher.encrypt(JSON.stringify(content), dataAad(logId));

  const decrypt = (logId: string, payload: string): WorkoutContent => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, dataAad(logId)));
      if (isWorkoutContent(parsed)) return parsed;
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

export { createWorkoutLogCodec };
export type { WorkoutLogCodec };
