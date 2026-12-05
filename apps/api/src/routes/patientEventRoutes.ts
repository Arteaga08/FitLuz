import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createCalendarEventController } from '../controllers/calendarEventController';
import { createChargeController } from '../controllers/chargeController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { AppointmentLifecycle } from '../services/appointmentLifecycle';
import type { CalendarEventService } from '../services/calendarEventService';
import type { ChargeService } from '../services/chargeService';
import { patientEventsQuerySchema } from '../validators/calendarEventValidators';
import { noStore } from './noStore';

type PatientEventRoutesDeps = {
  calendarEventService: CalendarEventService;
  appointmentLifecycle: AppointmentLifecycle;
  chargeService: ChargeService;
  protect: RequestHandler;
};

// Mounted at /patients/:id/events, so mergeParams is what exposes :id here.
const createPatientEventRouter = ({ calendarEventService, appointmentLifecycle, protect }: Omit<PatientEventRoutesDeps, 'chargeService'>): Router => {
  const router = Router({ mergeParams: true });
  const controller = createCalendarEventController({ calendarEventService, appointmentLifecycle });
  router.use(protect, noStore, objectIdParam('id'));
  router.get('/', validate(patientEventsQuerySchema, 'query'), controller.listForPatient);
  return router;
};

// Mounted at /patients/:id/balance, for the same reason.
const createPatientBalanceRouter = ({ chargeService, protect }: Pick<PatientEventRoutesDeps, 'chargeService' | 'protect'>): Router => {
  const router = Router({ mergeParams: true });
  const controller = createChargeController({ chargeService });
  router.use(protect, noStore, objectIdParam('id'));
  router.get('/', controller.balance);
  return router;
};

export { createPatientBalanceRouter, createPatientEventRouter };
