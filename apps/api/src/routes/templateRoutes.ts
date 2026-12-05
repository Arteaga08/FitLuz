import { Router } from 'express';
import type { RequestHandler } from 'express';
import type Joi from 'joi';
import { createTemplateController } from '../controllers/templateController';
import type { TemplateServiceLike } from '../controllers/templateController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import { listTemplatesQuerySchema } from '../validators/templateValidators';
import { noStore } from './noStore';

type TemplateRoutesDeps = {
  service: TemplateServiceLike;
  protect: RequestHandler;
  schemas: { create: Joi.ObjectSchema; update: Joi.ObjectSchema };
};

// One factory, mounted twice: /routine-templates and /diet-templates.
const createTemplateRouter = ({ service, protect, schemas }: TemplateRoutesDeps): Router => {
  const router = Router();
  const controller = createTemplateController({ service });
  router.use(protect, noStore);
  router.get('/', validate(listTemplatesQuerySchema, 'query'), controller.list);
  router.post('/', validate(schemas.create), controller.create);
  router.get('/:id', objectIdParam('id'), controller.get);
  router.patch('/:id', objectIdParam('id'), validate(schemas.update), controller.update);
  router.delete('/:id', objectIdParam('id'), controller.remove);
  return router;
};

export { createTemplateRouter };
