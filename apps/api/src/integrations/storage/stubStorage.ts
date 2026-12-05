import { randomUUID } from 'node:crypto';
import type { StoragePort, StoredImage } from './storagePort';

type StubStorage = StoragePort & {
  // What was uploaded and removed, so tests can assert on it.
  readonly uploaded: StoredImage[];
  readonly removed: string[];
};

const createStubStorage = (): StubStorage => {
  const uploaded: StoredImage[] = [];
  const removed: string[] = [];

  const upload: StoragePort['upload'] = async (_buffer, { folder }) => {
    const publicId = `${folder}/${randomUUID()}`;
    const image = { url: `https://stub.invalid/${publicId}`, publicId };
    uploaded.push(image);
    return image;
  };

  const remove: StoragePort['remove'] = async (publicId) => {
    removed.push(publicId);
  };

  return { upload, remove, uploaded, removed };
};

export { createStubStorage };
export type { StubStorage };
