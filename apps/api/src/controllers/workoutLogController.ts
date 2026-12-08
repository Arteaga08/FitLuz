import type { CommentsInput, RangeInput, WorkoutLogService } from '../services/workoutLogService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createWorkoutLogController = ({ workoutLogService }: { workoutLogService: WorkoutLogService }) => ({
  list: asyncHandler(async (req, res) => {
    const data = await workoutLogService.listForOwner(String(req.params.id), req.query as RangeInput);
    sendResponse(res, { message: 'Registros de entrenamiento.', data });
  }),
  get: asyncHandler(async (req, res) => {
    const data = await workoutLogService.getForOwner(String(req.params.id), String(req.params.logId));
    sendResponse(res, { message: 'Registro de entrenamiento.', data });
  }),
  comment: asyncHandler(async (req, res) => {
    const data = await workoutLogService.commentByOwner(
      String(req.params.id),
      String(req.params.logId),
      req.body as CommentsInput,
      getActor(req),
    );
    sendResponse(res, { message: 'Comentarios guardados.', data });
  }),
});

export { createWorkoutLogController };
