import type { ChargeService } from '../services/chargeService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

// The charge list answers with its own shape (items, meta and pendingCents together): see ChargeList in shared.
const createChargeController = ({ chargeService }: { chargeService: ChargeService }) => ({
  list: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Cobros cargados.', data: await chargeService.list(req.query as Record<string, unknown>) });
  }),
  balance: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Saldo cargado.', data: await chargeService.balanceForPatient(String(req.params.id)) });
  }),
});

export { createChargeController };
