import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createMeController } from '../controllers/meController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { OwnerRoutineService } from '../services/ownerRoutineService';
import type { OwnerWorkoutLogService } from '../services/ownerWorkoutLogService';
import { createOwnerRoutineSchema, saveOwnerWorkoutLogSchema, updateOwnerRoutineSchema } from '../validators/meValidators';
import { workoutRangeQuerySchema } from '../validators/workoutLogValidators';
import { noStore } from './noStore';

type MeRoutesDeps = {
  ownerRoutineService: OwnerRoutineService;
  ownerWorkoutLogService: OwnerWorkoutLogService;
  protect: RequestHandler;
};

// The owner's private notebook, mounted at /me. Nothing here is reachable from /portal or /patients.
const createMeRouter = ({ ownerRoutineService, ownerWorkoutLogService, protect }: MeRoutesDeps): Router => {
  const router = Router();
  const controller = createMeController({ ownerRoutineService, ownerWorkoutLogService });

  router.use(protect, noStore);
  router.get('/routines', controller.listRoutines);
  router.post('/routines', validate(createOwnerRoutineSchema), controller.createRoutine);
  router.get('/routines/:routineId', objectIdParam('routineId'), controller.getRoutine);
  router.patch('/routines/:routineId', objectIdParam('routineId'), validate(updateOwnerRoutineSchema), controller.updateRoutine);
  router.delete('/routines/:routineId', objectIdParam('routineId'), controller.removeRoutine);
  router.get('/routines/:routineId/workout-logs/:date', objectIdParam('routineId'), controller.getRoutineLog);
  router.put(
    '/routines/:routineId/workout-logs/:date',
    objectIdParam('routineId'),
    validate(saveOwnerWorkoutLogSchema),
    controller.saveRoutineLog,
  );
  router.get('/workout-logs', validate(workoutRangeQuerySchema, 'query'), controller.listLogs);
  router.get('/workout-logs/:logId', objectIdParam('logId'), controller.getLog);

  return router;
};

export { createMeRouter };
