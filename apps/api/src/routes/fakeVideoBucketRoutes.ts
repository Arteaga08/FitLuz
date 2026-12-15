import express, { Router } from 'express';
import { WORKOUT_VIDEO_CONTENT_TYPES, WORKOUT_VIDEO_MAX_BYTES } from '../config/workoutVideo';
import type { StubVideoStorage } from '../integrations/videoStorage/stubVideoStorage';
import { VIDEO_KEY_PREFIX, isVideoKey } from '../integrations/videoStorage/videoStoragePort';
import { AppError } from '../utils/AppError';
import { noStore } from './noStore';

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// What R2 would answer for the signed urls of the stub. Development and test only: the API never mounts it with real
// credentials, and loadEnv does not allow the stub in production.
const createFakeVideoBucketRouter = ({ storage }: { storage: StubVideoStorage }): Router => {
  const router = Router();
  const keyOf = (id: string | string[] | undefined): string => {
    const key = `${VIDEO_KEY_PREFIX}${String(id)}`;
    if (!ID_PATTERN.test(String(id)) || !isVideoKey(key)) throw new AppError('No encontramos ese recurso.', 404);
    return key;
  };

  router.use(noStore);
  router.put(
    '/:id',
    express.raw({ type: [...WORKOUT_VIDEO_CONTENT_TYPES], limit: WORKOUT_VIDEO_MAX_BYTES }),
    (req, res, next) => {
      const key = keyOf(req.params.id);
      const body: unknown = req.body;
      const contentType = (req.get('content-type') ?? '').toLowerCase();
      const accepted = Buffer.isBuffer(body) && storage.receiveUpload(key, { body, contentType });
      if (!accepted) return next(new AppError('Firma no válida.', 403));
      res.status(200).end();
      return undefined;
    },
  );
  router.get('/:id', (req, res) => {
    const object = storage.download(keyOf(req.params.id));
    if (!object) throw new AppError('No encontramos ese recurso.', 404);
    res.type(object.contentType).send(object.body);
  });

  return router;
};

export { createFakeVideoBucketRouter };
