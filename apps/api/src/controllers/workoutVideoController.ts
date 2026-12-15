import type { WorkoutVideoService } from '../services/workoutVideoService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createWorkoutVideoController = ({ workoutVideoService }: { workoutVideoService: WorkoutVideoService }) => ({
  readUrl: asyncHandler(async (req, res) => {
    const data = await workoutVideoService.readUrlForOwner(getActor(req), String(req.params.id), String(req.params.videoId));
    sendResponse(res, { message: 'Video del paciente.', data });
  }),
});

export { createWorkoutVideoController };
