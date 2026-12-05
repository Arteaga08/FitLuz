import { Router } from 'express';
import type { RequestHandler } from 'express';
import { EXERCISE_IMAGE_TYPES } from '../config/library';
import { createExerciseController } from '../controllers/exerciseController';
import { createImageUpload } from '../middlewares/imageUpload';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { ExerciseImageService } from '../services/exerciseImageService';
import type { ExerciseService } from '../services/exerciseService';
import { createExerciseSchema, listExercisesQuerySchema, updateExerciseSchema } from '../validators/exerciseValidators';
import { noStore } from './noStore';

type ExerciseRoutesDeps = {
  exerciseService: ExerciseService;
  exerciseImageService: ExerciseImageService;
  protect: RequestHandler;
  uploadLimiter: RequestHandler;
};

const createExerciseRouter = ({ exerciseService, exerciseImageService, protect, uploadLimiter }: ExerciseRoutesDeps): Router => {
  const router = Router();
  const controller = createExerciseController({ exerciseService, exerciseImageService });
  const imageUpload = createImageUpload({ field: 'image', types: EXERCISE_IMAGE_TYPES });
  router.use(protect, noStore);
  router.get('/', validate(listExercisesQuerySchema, 'query'), controller.list);
  router.post('/', validate(createExerciseSchema), controller.create);
  router.get('/:id', objectIdParam('id'), controller.get);
  router.patch('/:id', objectIdParam('id'), validate(updateExerciseSchema), controller.update);
  router.put('/:id/image', objectIdParam('id'), uploadLimiter, ...imageUpload, controller.setImage);
  router.delete('/:id/image', objectIdParam('id'), controller.removeImage);
  return router;
};

export { createExerciseRouter };
