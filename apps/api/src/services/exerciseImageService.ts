import type { ExerciseDto } from '@app/shared';
import type { Logger } from '../config/logger';
import type { StoragePort } from '../integrations/storage/storagePort';
import { Exercise } from '../models/Exercise';
import { AppError } from '../utils/AppError';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import type { ExerciseService } from './exerciseService';
import { createImageSwapper } from './imageSwapper';

type ExerciseImageServiceDeps = {
  storage: StoragePort;
  exercises: Pick<ExerciseService, 'findDoc' | 'get'>;
  audit: Pick<AuditService, 'record'>;
  logger: Pick<Logger, 'warn'>;
};

const NOT_FOUND_MESSAGE = 'No encontramos ese ejercicio.';

const createExerciseImageService = ({ storage, exercises, audit, logger }: ExerciseImageServiceDeps) => {
  const swapper = createImageSwapper({ storage, logger });

  // Only the exercise id: neither the url nor the storage id goes into the audit log.
  const record = (actor: Actor, action: string, targetId: string): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `exercise.${action}`, module: 'library', targetId, ip: actor.ip });

  // The exercise is checked before uploading anything, so a bad id never costs an upload.
  const setImage = async (id: string, file: { buffer: Buffer }, actor: Actor): Promise<ExerciseDto> => {
    const doc = await exercises.findDoc(id);
    await swapper.replace({
      folder: 'exercises',
      buffer: file.buffer,
      previousPublicId: doc.image?.publicId,
      save: async (image) => {
        const saved = await Exercise.findOneAndUpdate({ _id: doc._id }, { $set: { image } }, { returnDocument: 'after' });
        if (!saved) throw new AppError(NOT_FOUND_MESSAGE, 404);
      },
    });
    await record(actor, 'image_updated', doc.id);
    return exercises.get(doc.id);
  };

  // Idempotent: removing a photo that is not there is a success and records nothing.
  const removeImage = async (id: string, actor: Actor): Promise<ExerciseDto> => {
    const doc = await exercises.findDoc(id);
    const publicId = doc.image?.publicId;
    if (!publicId) return exercises.get(doc.id);
    await Exercise.updateOne({ _id: doc._id }, { $set: { image: null } });
    await swapper.discard(publicId);
    await record(actor, 'image_removed', doc.id);
    return exercises.get(doc.id);
  };

  return { setImage, removeImage };
};

type ExerciseImageService = ReturnType<typeof createExerciseImageService>;

export { createExerciseImageService };
export type { ExerciseImageService };
