import { Router } from 'express';
import type { RequestHandler } from 'express';
import { createMeasurementController } from '../controllers/measurementController';
import type { PdfController } from '../controllers/pdfController';
import { objectIdParam } from '../middlewares/objectIdParam';
import { validate } from '../middlewares/validate';
import type { MeasurementService } from '../services/measurementService';
import type { TrackingReportService } from '../services/trackingReportService';
import {
  compareQuerySchema,
  createMeasurementSchema,
  listMeasurementsQuerySchema,
  seriesQuerySchema,
  updateMeasurementSchema,
} from '../validators/measurementValidators';
import { noStore } from './noStore';

type MeasurementRoutesDeps = {
  measurementService: MeasurementService;
  trackingReportService: TrackingReportService;
  pdfController: PdfController;
  protect: RequestHandler;
  exportLimiter: RequestHandler;
  pdfLimiter: RequestHandler;
};

// Mounted at /patients/:id/measurements, so mergeParams is what exposes :id here.
const createMeasurementRouter = ({
  measurementService,
  trackingReportService,
  pdfController,
  protect,
  exportLimiter,
  pdfLimiter,
}: MeasurementRoutesDeps): Router => {
  const router = Router({ mergeParams: true });
  const controller = createMeasurementController({ measurementService, trackingReportService });
  const withPatient = objectIdParam('id');
  const withMeasurement = objectIdParam('measurementId');
  router.use(protect, noStore, withPatient);
  router.get('/', validate(listMeasurementsQuerySchema, 'query'), controller.list);
  router.post('/', validate(createMeasurementSchema), controller.create);
  // Static paths first, so they are never read as a :measurementId.
  router.get('/series', validate(seriesQuerySchema, 'query'), controller.series);
  router.get('/compare', validate(compareQuerySchema, 'query'), controller.compare);
  router.get('/export.csv', exportLimiter, controller.exportCsv);
  router.get('/export.pdf', pdfLimiter, pdfController.trackingHistory);
  router.get('/:measurementId', withMeasurement, controller.get);
  router.patch('/:measurementId', withMeasurement, validate(updateMeasurementSchema), controller.update);
  router.delete('/:measurementId', withMeasurement, controller.remove);
  return router;
};

export { createMeasurementRouter };
