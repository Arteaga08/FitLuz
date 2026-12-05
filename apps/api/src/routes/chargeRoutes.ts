import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createChargeController } from '../controllers/chargeController';
import { validate } from '../middlewares/validate';
import type { ChargeService } from '../services/chargeService';
import { listChargesQuerySchema } from '../validators/chargeValidators';
import { noStore } from './noStore';

type ChargeRoutesDeps = { chargeService: ChargeService; protect: RequestHandler };

const createChargeRouter = ({ chargeService, protect }: ChargeRoutesDeps): Router => {
  const router = Router();
  const controller = createChargeController({ chargeService });
  router.use(protect, noStore);
  router.get('/', validate(listChargesQuerySchema, 'query'), controller.list);
  return router;
};

export { createChargeRouter };
