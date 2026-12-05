import type { ExerciseImageService } from '../services/exerciseImageService';
import type { ExerciseCreateInput, ExerciseService, ExerciseUpdateInput } from '../services/exerciseService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type ExerciseControllerDeps = { exerciseService: ExerciseService; exerciseImageService: ExerciseImageService };

const createExerciseController = ({ exerciseService, exerciseImageService }: ExerciseControllerDeps) => ({
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await exerciseService.list(req.query);
    sendResponse(res, { message: 'Ejercicios cargados.', data: items, meta });
  }),
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Ejercicio cargado.', data: await exerciseService.get(String(req.params.id)) });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await exerciseService.create(req.body as ExerciseCreateInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Ejercicio guardado.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await exerciseService.update(String(req.params.id), req.body as ExerciseUpdateInput, getActor(req));
    sendResponse(res, { message: 'Ejercicio guardado.', data });
  }),
  setImage: asyncHandler(async (req, res) => {
    // imageUpload guarantees a verified file; this only narrows the type.
    if (!req.file) throw new AppError('Elige una imagen para subir.', 400);
    const data = await exerciseImageService.setImage(String(req.params.id), req.file, getActor(req));
    sendResponse(res, { message: 'Foto actualizada.', data });
  }),
  removeImage: asyncHandler(async (req, res) => {
    const data = await exerciseImageService.removeImage(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Foto eliminada.', data });
  }),
});

export { createExerciseController };
