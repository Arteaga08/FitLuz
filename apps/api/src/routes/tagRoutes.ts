import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createTagController } from '../controllers/tagController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { TagService } from '../services/tagService';
import { createTagSchema, updateTagSchema } from '../validators/tagValidators';
import { noStore } from './noStore';

const createTagRouter = ({ tagService, protect }: { tagService: TagService; protect: RequestHandler }): Router => {
  const router = Router();
  const controller = createTagController({ tagService });
  router.use(protect, noStore);
  router.get('/', controller.list);
  router.post('/', validate(createTagSchema), controller.create);
  router.patch('/:id', objectIdParam('id'), validate(updateTagSchema), controller.update);
  router.delete('/:id', objectIdParam('id'), controller.remove);
  return router;
};

export { createTagRouter };
