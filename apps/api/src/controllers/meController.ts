import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';
import type { OwnerRoutineService } from '../services/ownerRoutineService';
import type { OwnerSaveInput, OwnerWorkoutLogService, RangeInput } from '../services/ownerWorkoutLogService';

type MeControllerDeps = { ownerRoutineService: OwnerRoutineService; ownerWorkoutLogService: OwnerWorkoutLogService };

// The id of the signed-in user is the only owner key: it never comes from the URL or the body.
const userIdOf = (req: Parameters<typeof getActor>[0]): string => getActor(req).actorId;

const createMeController = ({ ownerRoutineService, ownerWorkoutLogService }: MeControllerDeps) => ({
  listRoutines: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Rutinas cargadas.', data: await ownerRoutineService.list(userIdOf(req)) });
  }),
  createRoutine: asyncHandler(async (req, res) => {
    const data = await ownerRoutineService.create(userIdOf(req), req.body as never, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Rutina guardada.', data });
  }),
  getRoutine: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Rutina cargada.', data: await ownerRoutineService.get(userIdOf(req), String(req.params.routineId)) });
  }),
  updateRoutine: asyncHandler(async (req, res) => {
    const data = await ownerRoutineService.update(userIdOf(req), String(req.params.routineId), req.body as never, getActor(req));
    sendResponse(res, { message: 'Rutina guardada.', data });
  }),
  removeRoutine: asyncHandler(async (req, res) => {
    await ownerRoutineService.remove(userIdOf(req), String(req.params.routineId), getActor(req));
    sendResponse(res, { message: 'Rutina eliminada.' });
  }),
  getRoutineLog: asyncHandler(async (req, res) => {
    const log = await ownerWorkoutLogService.getByRoutineDay(userIdOf(req), String(req.params.routineId), String(req.params.date));
    sendResponse(res, { message: 'Tu registro.', data: { log } });
  }),
  saveRoutineLog: asyncHandler(async (req, res) => {
    const data = await ownerWorkoutLogService.save(userIdOf(req), String(req.params.routineId), String(req.params.date), req.body as OwnerSaveInput);
    sendResponse(res, { message: 'Guardado.', data });
  }),
  listLogs: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Tus registros.', data: await ownerWorkoutLogService.list(userIdOf(req), req.query as RangeInput) });
  }),
  getLog: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Tu registro.', data: await ownerWorkoutLogService.get(userIdOf(req), String(req.params.logId)) });
  }),
});

export { createMeController };
