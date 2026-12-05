import type { CalendarLabelService } from '../services/calendarLabelService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type LabelBody = { name?: string; color?: string; active?: boolean };

const createCalendarLabelController = ({ calendarLabelService }: { calendarLabelService: CalendarLabelService }) => ({
  list: asyncHandler(async (req, res) => {
    const { includeArchived = false } = req.query as { includeArchived?: boolean };
    sendResponse(res, { message: 'Etiquetas cargadas.', data: await calendarLabelService.list({ includeArchived }) });
  }),
  create: asyncHandler(async (req, res) => {
    const data = await calendarLabelService.create(req.body as { name: string; color?: string }, getActor(req));
    sendResponse(res, { statusCode: 201, message: 'Etiqueta creada.', data });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await calendarLabelService.update(String(req.params.id), req.body as LabelBody, getActor(req));
    sendResponse(res, { message: 'Etiqueta guardada.', data });
  }),
});

export { createCalendarLabelController };
