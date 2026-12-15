import type { Env } from '../../config/env';
import type { Logger } from '../../config/logger';
import { createR2VideoStorage } from './r2VideoStorage';
import { createStubVideoStorage } from './stubVideoStorage';
import type { StubVideoStorage } from './stubVideoStorage';
import type { VideoStorage } from './videoStoragePort';

type CreateVideoStorageDeps = { env: Pick<Env, 'videoStorage'>; logger: Pick<Logger, 'error' | 'warn'> };

// Real storage with credentials; otherwise the stub (loadEnv only allows that outside production).
const createVideoStorage = ({ env, logger }: CreateVideoStorageDeps): VideoStorage | StubVideoStorage => {
  if (!env.videoStorage) {
    logger.warn('R2 credentials not set: using the in-memory stub video storage, no real uploads');
    return createStubVideoStorage();
  }
  return createR2VideoStorage({ credentials: env.videoStorage, logger });
};

export { createVideoStorage };
