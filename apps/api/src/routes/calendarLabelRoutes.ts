import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createCalendarLabelController } from '../controllers/calendarLabelController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { CalendarLabelService } from '../services/calendarLabelService';
import {
  createCalendarLabelSchema,
  listCalendarLabelsQuerySchema,
  updateCalendarLabelSchema,
} from '../validators/calendarLabelValidators';
import { noStore } from './noStore';

type CalendarLabelRoutesDeps = { calendarLabelService: CalendarLabelService; protect: RequestHandler };

const createCalendarLabelRouter = ({ calendarLabelService, protect }: CalendarLabelRoutesDeps): Router => {
  const router = Router();
  const controller = createCalendarLabelController({ calendarLabelService });
  router.use(protect, noStore);
  router.get('/', validate(listCalendarLabelsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createCalendarLabelSchema), controller.create);
  router.patch('/:id', objectIdParam('id'), validate(updateCalendarLabelSchema), controller.update);
  return router;
};

export { createCalendarLabelRouter };
