import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createCalendarEventController } from '../controllers/calendarEventController';
import { createWhatsappLinkController } from '../controllers/whatsappLinkController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { AppointmentLifecycle } from '../services/appointmentLifecycle';
import type { CalendarEventService } from '../services/calendarEventService';
import type { WhatsappLinkService } from '../services/whatsappLinkService';
import {
  changeStatusSchema,
  createCalendarEventSchema,
  markPaymentSchema,
  rangeQuerySchema,
  rescheduleSchema,
  updateCalendarEventSchema,
} from '../validators/calendarEventValidators';
import { noStore } from './noStore';

type CalendarEventRoutesDeps = {
  calendarEventService: CalendarEventService;
  appointmentLifecycle: AppointmentLifecycle;
  whatsappLinkService: WhatsappLinkService;
  protect: RequestHandler;
};

const createCalendarEventRouter = ({
  calendarEventService,
  appointmentLifecycle,
  whatsappLinkService,
  protect,
}: CalendarEventRoutesDeps): Router => {
  const router = Router();
  const controller = createCalendarEventController({ calendarEventService, appointmentLifecycle });
  const whatsappLink = createWhatsappLinkController({ whatsappLinkService });
  const withId = objectIdParam('id');
  router.use(protect, noStore);
  router.get('/', validate(rangeQuerySchema, 'query'), controller.list);
  router.post('/', validate(createCalendarEventSchema), controller.create);
  router.get('/:id', withId, controller.get);
  router.get('/:id/whatsapp-link', withId, whatsappLink.forEvent);
  router.patch('/:id', withId, validate(updateCalendarEventSchema), controller.update);
  router.delete('/:id', withId, controller.remove);
  router.post('/:id/status', withId, validate(changeStatusSchema), controller.changeStatus);
  router.post('/:id/reschedule', withId, validate(rescheduleSchema), controller.reschedule);
  router.post('/:id/payment', withId, validate(markPaymentSchema), controller.markPayment);
  return router;
};

export { createCalendarEventRouter };
