import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPlanController } from '../controllers/planController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { PlanLifecycle } from '../services/planLifecycle';
import type { PlanService } from '../services/planService';
import { createPlanSchema } from '../validators/planValidators';
import { noStore } from './noStore';

type PatientPlanRoutesDeps = { planService: PlanService; planLifecycle: PlanLifecycle; protect: RequestHandler };

// Mounted at /patients/:id/plans, so mergeParams is what exposes :id here.
const createPatientPlanRouter = ({ planService, planLifecycle, protect }: PatientPlanRoutesDeps): Router => {
  const router = Router({ mergeParams: true });
  const controller = createPlanController({ planService, planLifecycle });
  router.use(protect, noStore, objectIdParam('id'));
  router.get('/', controller.listForPatient);
  router.post('/', validate(createPlanSchema), controller.create);
  return router;
};

export { createPatientPlanRouter };
