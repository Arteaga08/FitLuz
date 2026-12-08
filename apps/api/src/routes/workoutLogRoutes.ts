import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createWorkoutLogController } from '../controllers/workoutLogController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { WorkoutLogService } from '../services/workoutLogService';
import { commentWorkoutLogSchema, workoutRangeQuerySchema } from '../validators/workoutLogValidators';
import { noStore } from './noStore';

type WorkoutLogRoutesDeps = { workoutLogService: WorkoutLogService; protect: RequestHandler };

// Her side of the workout log, mounted at /patients/:id/workout-logs.
const createWorkoutLogRouter = ({ workoutLogService, protect }: WorkoutLogRoutesDeps): Router => {
  const router = Router({ mergeParams: true });
  const controller = createWorkoutLogController({ workoutLogService });

  router.use(protect, noStore, objectIdParam('id'));
  router.get('/', validate(workoutRangeQuerySchema, 'query'), controller.list);
  router.get('/:logId', objectIdParam('logId'), controller.get);
  router.put('/:logId/comments', objectIdParam('logId'), validate(commentWorkoutLogSchema), controller.comment);

  return router;
};

export { createWorkoutLogRouter };
