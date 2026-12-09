import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createMeController } from '../controllers/meController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { OwnerRoutineService } from '../services/ownerRoutineService';
import { createOwnerRoutineSchema, updateOwnerRoutineSchema } from '../validators/meValidators';
import { noStore } from './noStore';

type MeRoutesDeps = { ownerRoutineService: OwnerRoutineService; protect: RequestHandler };

// The owner's private notebook, mounted at /me. Nothing here is reachable from /portal or /patients.
const createMeRouter = ({ ownerRoutineService, protect }: MeRoutesDeps): Router => {
  const router = Router();
  const controller = createMeController({ ownerRoutineService });

  router.use(protect, noStore);
  router.get('/routines', controller.listRoutines);
  router.post('/routines', validate(createOwnerRoutineSchema), controller.createRoutine);
  router.get('/routines/:routineId', objectIdParam('routineId'), controller.getRoutine);
  router.patch('/routines/:routineId', objectIdParam('routineId'), validate(updateOwnerRoutineSchema), controller.updateRoutine);
  router.delete('/routines/:routineId', objectIdParam('routineId'), controller.removeRoutine);

  return router;
};

export { createMeRouter };
