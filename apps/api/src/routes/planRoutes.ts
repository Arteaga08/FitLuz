import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPlanController } from '../controllers/planController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { PlanLifecycle } from '../services/planLifecycle';
import type { PlanService } from '../services/planService';
import { applyTemplateSchema, duplicatePlanSchema, updatePlanSchema } from '../validators/planValidators';
import { noStore } from './noStore';

type PlanRoutesDeps = { planService: PlanService; planLifecycle: PlanLifecycle; protect: RequestHandler };

const createPlanRouter = ({ planService, planLifecycle, protect }: PlanRoutesDeps): Router => {
  const router = Router();
  const controller = createPlanController({ planService, planLifecycle });
  router.use(protect, noStore);
  router.get('/:id', objectIdParam('id'), controller.get);
  router.patch('/:id', objectIdParam('id'), validate(updatePlanSchema), controller.update);
  router.delete('/:id', objectIdParam('id'), controller.remove);
  router.get('/:id/weeks/:weekNumber', objectIdParam('id'), controller.week);
  router.post('/:id/activate', objectIdParam('id'), controller.activate);
  router.post('/:id/archive', objectIdParam('id'), controller.archive);
  router.post('/:id/duplicate', objectIdParam('id'), validate(duplicatePlanSchema), controller.duplicate);
  router.post('/:id/apply-template', objectIdParam('id'), validate(applyTemplateSchema), controller.applyTemplate);
  return router;
};

export { createPlanRouter };
