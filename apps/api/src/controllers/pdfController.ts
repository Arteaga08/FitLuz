import type { PatientRecordPdfService } from '../services/patientRecordPdfService';
import type { PlanPdfService } from '../services/planPdfService';
import type { TrackingPdfService } from '../services/trackingPdfService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendPdf } from '../utils/sendPdf';

type PdfControllerDeps = {
  planPdfService: PlanPdfService;
  patientRecordPdfService: PatientRecordPdfService;
  trackingPdfService: TrackingPdfService;
};

// The three downloads live together; each one is mounted on the router that owns its path.
const createPdfController = ({ planPdfService, patientRecordPdfService, trackingPdfService }: PdfControllerDeps) => ({
  plan: asyncHandler(async (req, res) => {
    sendPdf(res, await planPdfService.generate(String(req.params.id), getActor(req)));
  }),
  patientRecord: asyncHandler(async (req, res) => {
    sendPdf(res, await patientRecordPdfService.generate(String(req.params.id), getActor(req)));
  }),
  trackingHistory: asyncHandler(async (req, res) => {
    sendPdf(res, await trackingPdfService.generate(String(req.params.id), getActor(req)));
  }),
});

type PdfController = ReturnType<typeof createPdfController>;

export { createPdfController };
export type { PdfController };
