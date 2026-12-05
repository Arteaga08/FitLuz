import type { STORAGE_FOLDERS } from '../../config/library';

type StorageFolder = (typeof STORAGE_FOLDERS)[number];
type StoredImage = { url: string; publicId: string };

// What the services know about file storage. Cloudinary in production, an in-memory stub in development and test.
type StoragePort = {
  upload: (buffer: Buffer, options: { folder: StorageFolder }) => Promise<StoredImage>;
  remove: (publicId: string) => Promise<void>;
};

export type { StorageFolder, StoragePort, StoredImage };
