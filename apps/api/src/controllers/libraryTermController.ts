import type { LibraryTermService, LibraryTermUpdateInput } from '../services/libraryTermService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type LibraryTermMessages = { listed: string; created: string; saved: string };

// One controller for categories and equipment; only the wording of the answers changes.
const createLibraryTermController = ({ service, messages }: { service: LibraryTermService; messages: LibraryTermMessages }) => ({
  list: asyncHandler(async (req, res) => {
    const { includeArchived = false } = req.query as { includeArchived?: boolean };
    sendResponse(res, { message: messages.listed, data: await service.list({ includeArchived }) });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await service.create(req.body as { name: string }, getActor(req));
    sendResponse(res, { statusCode: 201, message: messages.created, data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await service.update(String(req.params.id), req.body as LibraryTermUpdateInput, getActor(req));
    sendResponse(res, { message: messages.saved, data });
  }),
});

export { createLibraryTermController };
export type { LibraryTermMessages };
