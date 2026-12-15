import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createWorkoutVideoController } from '../controllers/workoutVideoController';
import { objectIdParam } from '../middlewares/objectIdParam';
import type { WorkoutVideoService } from '../services/workoutVideoService';
import { noStore } from './noStore';

type WorkoutVideoRoutesDeps = { workoutVideoService: WorkoutVideoService; protect: RequestHandler };

// Her side of the videos, mounted at /patients/:id/workout-videos. She watches; she never deletes.
const createWorkoutVideoRouter = ({ workoutVideoService, protect }: WorkoutVideoRoutesDeps): Router => {
  const router = Router({ mergeParams: true });
  const controller = createWorkoutVideoController({ workoutVideoService });

  router.use(protect, noStore, objectIdParam('id'));
  router.get('/:videoId/url', objectIdParam('videoId'), controller.readUrl);

  return router;
};

export { createWorkoutVideoRouter };
