import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createLibraryTermController } from '../controllers/libraryTermController';
import type { LibraryTermMessages } from '../controllers/libraryTermController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { LibraryTermService } from '../services/libraryTermService';
import {
  createLibraryTermSchema,
  listLibraryTermsQuerySchema,
  updateLibraryTermSchema,
} from '../validators/libraryTermValidators';
import { noStore } from './noStore';

type LibraryTermRoutesDeps = { service: LibraryTermService; messages: LibraryTermMessages; protect: RequestHandler };

// One factory, mounted twice: /exercise-categories and /exercise-equipment.
const createLibraryTermRouter = ({ service, messages, protect }: LibraryTermRoutesDeps): Router => {
  const router = Router();
  const controller = createLibraryTermController({ service, messages });
  router.use(protect, noStore);
  router.get('/', validate(listLibraryTermsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createLibraryTermSchema), controller.create);
  router.patch('/:id', objectIdParam('id'), validate(updateLibraryTermSchema), controller.update);
  return router;
};

export { createLibraryTermRouter };
