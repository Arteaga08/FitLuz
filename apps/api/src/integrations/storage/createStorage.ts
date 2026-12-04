import { v2 as cloudinary } from 'cloudinary';
import type { Env } from '../../config/env';
import type { Logger } from '../../config/logger';
import { createCloudinaryStorage } from './cloudinaryStorage';
import { createStubStorage } from './stubStorage';
import type { StubStorage } from './stubStorage';
import type { StoragePort } from './storagePort';

type CreateStorageDeps = { env: Pick<Env, 'storage'>; logger: Pick<Logger, 'error' | 'warn'> };

// Real storage with credentials; otherwise the stub (loadEnv only allows that outside production).
const createStorage = ({ env, logger }: CreateStorageDeps): StoragePort | StubStorage => {
  if (!env.storage) {
    logger.warn('Cloudinary credentials not set: using the in-memory stub storage, no real uploads');
    return createStubStorage();
  }
  cloudinary.config({
    cloud_name: env.storage.cloudName,
    api_key: env.storage.apiKey,
    api_secret: env.storage.apiSecret,
    secure: true,
  });
  return createCloudinaryStorage({ client: cloudinary, logger });
};

export { createStorage };
