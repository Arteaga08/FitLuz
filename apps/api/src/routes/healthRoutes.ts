import { Router } from 'express';
import { createHealthController } from '../controllers/healthController';

type HealthRoutesDeps = {
  isDbReady: () => boolean;
};

const createHealthRouter = ({ isDbReady }: HealthRoutesDeps): Router => {
  const router = Router();
  const controller = createHealthController({ isDbReady });
  router.get('/', controller.live);
  router.get('/ready', controller.ready);
  return router;
};

export { createHealthRouter };
