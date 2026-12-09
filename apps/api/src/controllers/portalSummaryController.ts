import type { PortalSummaryService } from '../services/portalSummaryService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

type PortalSummaryControllerDeps = { portalSummaryService: PortalSummaryService };

// The patient id always comes from the session, never from the request.
const createPortalSummaryController = ({ portalSummaryService }: PortalSummaryControllerDeps) => ({
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Tu resumen.', data: await portalSummaryService.getSummary(req.portal!.patientId) });
  }),
});

export { createPortalSummaryController };
