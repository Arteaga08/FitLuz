import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';
import { DECRYPT_FAILED_MESSAGE, hasWorkoutShape, normalizeWorkoutContent } from './workoutLogCodec';
import type { StoredWorkoutContent, StoredWorkoutExercise } from './workoutLogCodec';

type OwnerWorkoutLogCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

// What is encrypted for one session of the owner: the shape of a patient's log, and each exercise says whether it was
// added for that session (it is not in the routine). Nobody comments on her log.
type StoredOwnerExercise = StoredWorkoutExercise & { extra: boolean };
type StoredOwnerContent = Omit<StoredWorkoutContent, 'exercises'> & { exercises: StoredOwnerExercise[] };

// Binds the ciphertext to its log, and to this collection: a patient's log cannot be passed off as hers, nor hers as a
// patient's.
const dataAad = (logId: string): string => `owner_workout_log:${logId}:data`;

const createOwnerWorkoutLogCodec = ({ cipher, logger }: OwnerWorkoutLogCodecDeps) => {
  const encrypt = (logId: string, content: StoredOwnerContent): string => cipher.encrypt(JSON.stringify(content), dataAad(logId));

  const decrypt = (logId: string, payload: string): StoredOwnerContent => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, dataAad(logId)));
      if (hasWorkoutShape(parsed) && parsed.exercises.every((exercise) => typeof exercise.extra === 'boolean')) {
        return normalizeWorkoutContent(parsed) as unknown as StoredOwnerContent;
      }
    } catch {
      // Falls through to the generic failure below.
    }
    // Only the id: the error message and the payload could leak what she trained.
    logger.error({ ownerWorkoutLogId: logId }, 'Owner workout log could not be decrypted');
    throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
  };

  return { encrypt, decrypt };
};

type OwnerWorkoutLogCodec = ReturnType<typeof createOwnerWorkoutLogCodec>;

export { createOwnerWorkoutLogCodec };
export type { OwnerWorkoutLogCodec, StoredOwnerContent, StoredOwnerExercise };
