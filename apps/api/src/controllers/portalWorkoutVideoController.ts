import type { UploadInput, WorkoutVideoService } from '../services/workoutVideoService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendResponse } from '../utils/sendResponse';

// The patient always comes from the session, never from the URL or the body.
const createPortalWorkoutVideoController = ({ workoutVideoService }: { workoutVideoService: WorkoutVideoService }) => ({
  requestUpload: asyncHandler(async (req, res) => {
    const data = await workoutVideoService.requestUpload(
      { patientId: req.portal!.patientId, ip: req.ip },
      String(req.params.logId),
      req.body as UploadInput,
    );
    sendResponse(res, { statusCode: 201, message: 'Listo para subir tu video.', data });
  }),
  confirm: asyncHandler(async (req, res) => {
    const video = await workoutVideoService.confirm({ patientId: req.portal!.patientId, ip: req.ip }, String(req.params.videoId));
    sendResponse(res, { message: 'Tu video quedó guardado.', data: { video } });
  }),
  readUrl: asyncHandler(async (req, res) => {
    const data = await workoutVideoService.readUrlForPatient({ patientId: req.portal!.patientId, ip: req.ip }, String(req.params.videoId));
    sendResponse(res, { message: 'Tu video.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await workoutVideoService.remove({ patientId: req.portal!.patientId, ip: req.ip }, String(req.params.videoId));
    sendResponse(res, { message: 'Video borrado.' });
  }),
});

export { createPortalWorkoutVideoController };
