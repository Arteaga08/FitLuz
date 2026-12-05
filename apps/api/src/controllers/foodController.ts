import type { FoodInput, FoodService, FoodUpdateInput } from '../services/foodService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createFoodController = ({ foodService }: { foodService: FoodService }) => ({
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await foodService.list(req.query);
    sendResponse(res, { message: 'Alimentos cargados.', data: items, meta });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await foodService.create(req.body as FoodInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Alimento guardado.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await foodService.update(String(req.params.id), req.body as FoodUpdateInput, getActor(req));
    sendResponse(res, { message: 'Alimento guardado.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await foodService.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Alimento eliminado.' });
  }),
});

export { createFoodController };
