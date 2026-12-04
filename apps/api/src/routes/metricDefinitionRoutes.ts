import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createMetricDefinitionController } from '../controllers/metricDefinitionController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { MetricDefinitionService } from '../services/metricDefinitionService';
import {
  createMetricDefinitionSchema,
  listMetricDefinitionsQuerySchema,
  updateMetricDefinitionSchema,
} from '../validators/metricDefinitionValidators';
import { noStore } from './noStore';

type MetricDefinitionRoutesDeps = { metricDefinitionService: MetricDefinitionService; protect: RequestHandler };

const createMetricDefinitionRouter = ({ metricDefinitionService, protect }: MetricDefinitionRoutesDeps): Router => {
  const router = Router();
  const controller = createMetricDefinitionController({ metricDefinitionService });
  router.use(protect, noStore);
  router.get('/', validate(listMetricDefinitionsQuerySchema, 'query'), controller.catalog);
  router.post('/', validate(createMetricDefinitionSchema), controller.create);
  router.patch('/:id', objectIdParam('id'), validate(updateMetricDefinitionSchema), controller.update);
  return router;
};

export { createMetricDefinitionRouter };
