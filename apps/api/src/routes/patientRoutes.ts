import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createPatientController } from '../controllers/patientController';
import type { PdfController } from '../controllers/pdfController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { ConsentService } from '../services/consentService';
import type { PatientExportService } from '../services/patientExportService';
import type { PatientService } from '../services/patientService';
import { exportPatientsQuerySchema } from '../validators/measurementValidators';
import {
  createPatientSchema,
  listPatientsQuerySchema,
  statusSchema,
  updatePatientSchema,
} from '../validators/patientValidators';
import { noStore } from './noStore';

type PatientRoutesDeps = {
  patientService: PatientService;
  consentService: ConsentService;
  patientExportService: PatientExportService;
  pdfController: PdfController;
  protect: RequestHandler;
  exportLimiter: RequestHandler;
  pdfLimiter: RequestHandler;
};

const createPatientRouter = ({
  patientService,
  consentService,
  patientExportService,
  pdfController,
  protect,
  exportLimiter,
  pdfLimiter,
}: PatientRoutesDeps): Router => {
  const router = Router();
  const controller = createPatientController({ patientService, consentService, patientExportService });
  const withId = objectIdParam('id');
  router.use(protect, noStore);
  router.get('/', validate(listPatientsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createPatientSchema), controller.create);
  // Before /:id, or "export.csv" would be read as an id.
  router.get('/export.csv', exportLimiter, validate(exportPatientsQuerySchema, 'query'), controller.exportCsv);
  router.get('/:id/record.pdf', withId, pdfLimiter, pdfController.patientRecord);
  router.get('/:id', withId, controller.get);
  router.patch('/:id', withId, validate(updatePatientSchema), controller.update);
  router.patch('/:id/status', withId, validate(statusSchema), controller.setStatus);
  router.delete('/:id', withId, controller.remove);
  router.post('/:id/consent-link', withId, controller.createConsentLink);
  router.get('/:id/consents', withId, controller.listConsents);
  return router;
};

export { createPatientRouter };
