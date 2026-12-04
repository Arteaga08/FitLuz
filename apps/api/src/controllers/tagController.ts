import type { TagInput, TagService } from '../services/tagService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

const createTagController = ({ tagService }: { tagService: TagService }) => ({
  list: asyncHandler(async (_req, res) => {
    sendResponse(res, { message: 'Etiquetas cargadas.', data: await tagService.list() });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await tagService.create(req.body as TagInput, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Etiqueta creada.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await tagService.update(String(req.params.id), req.body as TagInput, getActor(req));
    sendResponse(res, { message: 'Etiqueta guardada.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await tagService.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Etiqueta eliminada.' });
  }),
});

export { createTagController };
