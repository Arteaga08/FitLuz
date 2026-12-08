import type { OverviewService } from '../services/overviewService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

type OverviewControllerDeps = { overviewService: OverviewService };

const createOverviewController = ({ overviewService }: OverviewControllerDeps) => ({
  get: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Inicio cargado.', data: await overviewService.get() });
  }),
});

export { createOverviewController };
