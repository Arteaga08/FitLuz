import type { PortalPlanService } from '../services/portalPlanService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

type PortalPlanControllerDeps = { portalPlanService: PortalPlanService };

// The patient id always comes from the session, never from the request.
const createPortalPlanController = ({ portalPlanService }: PortalPlanControllerDeps) => ({
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Tu plan.', data: await portalPlanService.getPlan(req.portal!.patientId) });
  }),
});

export { createPortalPlanController };
