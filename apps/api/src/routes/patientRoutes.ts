import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPatientController } from '../controllers/patientController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { ConsentService } from '../services/consentService';
import type { PatientService } from '../services/patientService';
import {
  createPatientSchema,
  listPatientsQuerySchema,
  statusSchema,
  updatePatientSchema,
} from '../validators/patientValidators';
import { noStore } from './noStore';

type PatientRoutesDeps = { patientService: PatientService; consentService: ConsentService; protect: RequestHandler };

const createPatientRouter = ({ patientService, consentService, protect }: PatientRoutesDeps): Router => {
  const router = Router();
  const controller = createPatientController({ patientService, consentService });
  const withId = objectIdParam('id');
  router.use(protect, noStore);
  router.get('/', validate(listPatientsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createPatientSchema), controller.create);
  router.get('/:id', withId, controller.get);
  router.patch('/:id', withId, validate(updatePatientSchema), controller.update);
  router.patch('/:id/status', withId, validate(statusSchema), controller.setStatus);
  router.delete('/:id', withId, controller.remove);
  router.post('/:id/consent-link', withId, controller.createConsentLink);
  router.get('/:id/consents', withId, controller.listConsents);
  return router;
};

export { createPatientRouter };
