import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createFoodController } from '../controllers/foodController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { FoodService } from '../services/foodService';
import { createFoodSchema, listFoodsQuerySchema, updateFoodSchema } from '../validators/foodValidators';
import { noStore } from './noStore';

const createFoodRouter = ({ foodService, protect }: { foodService: FoodService; protect: RequestHandler }): Router => {
  const router = Router();
  const controller = createFoodController({ foodService });
  router.use(protect, noStore);
  router.get('/', validate(listFoodsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createFoodSchema), controller.create);
  router.patch('/:id', objectIdParam('id'), validate(updateFoodSchema), controller.update);
  router.delete('/:id', objectIdParam('id'), controller.remove);
  return router;
};

export { createFoodRouter };
