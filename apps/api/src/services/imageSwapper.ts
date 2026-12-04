import type { Logger } from '../config/logger';
import type { StorageFolder, StoragePort, StoredImage } from '../integrations/storage/storagePort';

type ImageSwapperDeps = { storage: StoragePort; logger: Pick<Logger, 'warn'> };

type ReplaceInput = {
  folder: StorageFolder;
  buffer: Buffer;
  // Storage id of the file being replaced, if any.
  previousPublicId?: string | undefined;
  // Writes the new reference to the database. It throws when it cannot (e.g. the owner was deleted meanwhile).
  save: (image: StoredImage) => Promise<void>;
};

// Shared by every feature that keeps one image per record (exercise photo, logo).
const createImageSwapper = ({ storage, logger }: ImageSwapperDeps) => {
  // Best-effort: an orphan file costs a little storage, but must never fail a request that already worked.
  // Only the public id is logged: provider messages can carry request details.
  const discard = async (publicId: string): Promise<void> => {
    try {
      await storage.remove(publicId);
    } catch {
      logger.warn({ publicId }, 'Image could not be removed from storage');
    }
  };

  // Upload first, then save, then delete the old file: a failure at any step never loses the current image.
  // If saving fails, the file just uploaded is deleted again so it does not stay orphaned.
  const replace = async ({ folder, buffer, previousPublicId, save }: ReplaceInput): Promise<void> => {
    const uploaded = await storage.upload(buffer, { folder });
    try {
      await save(uploaded);
    } catch (error) {
      await discard(uploaded.publicId);
      throw error;
    }
    if (previousPublicId) await discard(previousPublicId);
  };

  return { replace, discard };
};

type ImageSwapper = ReturnType<typeof createImageSwapper>;

export { createImageSwapper };
export type { ImageSwapper };
