import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createOverviewController } from '../controllers/overviewController';
import type { OverviewService } from '../services/overviewService';
import { noStore } from './noStore';

type OverviewRoutesDeps = { overviewService: OverviewService; protect: RequestHandler };

const createOverviewRouter = ({ overviewService, protect }: OverviewRoutesDeps): Router => {
  const router = Router();
  const controller = createOverviewController({ overviewService });
  router.use(protect, noStore);
  router.get('/', controller.get);
  return router;
};

export { createOverviewRouter };
