import type { PlanPdfService } from '../services/planPdfService';
import type { PortalPlanService } from '../services/portalPlanService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPdf } from '../utils/sendPdf';
import { sendResponse } from '../utils/sendResponse';

type PortalPlanControllerDeps = {
  portalPlanService: PortalPlanService;
  planPdfService: Pick<PlanPdfService, 'generateForPatient'>;
};

// The patient id always comes from the session, never from the request.
const createPortalPlanController = ({ portalPlanService, planPdfService }: PortalPlanControllerDeps) => ({
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Tu plan.', data: await portalPlanService.getPlan(req.portal!.patientId) });
  }),
  pdf: asyncHandler(async (req, res) => {
    const { patientId } = req.portal!;
    const planId = await portalPlanService.activePlanId(patientId);
    sendPdf(res, await planPdfService.generateForPatient(planId, { patientId, ip: req.ip }));
  }),
});

export { createPortalPlanController };
