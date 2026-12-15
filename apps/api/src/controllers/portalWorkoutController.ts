import type { RangeInput, SaveInput, WorkoutLogService } from '../services/workoutLogService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

// The patient always comes from the session, never from the URL or the body.
const createPortalWorkoutController = ({ workoutLogService }: { workoutLogService: WorkoutLogService }) => ({
  list: asyncHandler(async (req, res) => {
    const data = await workoutLogService.listForPatient(req.portal!.patientId, req.query as RangeInput);
    sendResponse(res, { message: 'Tus registros.', data });
  }),
  get: asyncHandler(async (req, res) => {
    const log = await workoutLogService.getForPatient(
      req.portal!.patientId,
      String(req.params.date),
      String(req.query.session),
    );
    sendResponse(res, { message: 'Tu registro.', data: { log } });
  }),
  save: asyncHandler(async (req, res) => {
    const data = await workoutLogService.saveByPatient(req.portal!.patientId, String(req.params.date), String(req.query.session), req.body as SaveInput);
    sendResponse(res, { message: 'Guardado.', data });
  }),
});

export { createPortalWorkoutController };
