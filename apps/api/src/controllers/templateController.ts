import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';
import type { PaginationMeta } from '@app/shared';

// The structural slice of a template service the controller needs; both kinds satisfy it.
type TemplateServiceLike = {
  list: (query: Record<string, unknown>) => Promise<{ items: unknown[]; meta: PaginationMeta }>;
  get: (id: string) => Promise<unknown>;
  create: (input: never, actor: ReturnType<typeof getActor>) => Promise<unknown>;
  update: (id: string, input: never, actor: ReturnType<typeof getActor>) => Promise<unknown>;
  remove: (id: string, actor: ReturnType<typeof getActor>) => Promise<void>;
};

const createTemplateController = ({ service }: { service: TemplateServiceLike }) => ({
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await service.list(req.query as Record<string, unknown>);
    sendResponse(res, { message: 'Plantillas cargadas.', data: items, meta });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await service.create(req.body as never, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Plantilla guardada.', data });
  }),
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Plantilla cargada.', data: await service.get(String(req.params.id)) });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await service.update(String(req.params.id), req.body as never, getActor(req));
    sendResponse(res, { message: 'Plantilla guardada.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await service.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Plantilla eliminada.' });
  }),
});

export { createTemplateController };
export type { TemplateServiceLike };
