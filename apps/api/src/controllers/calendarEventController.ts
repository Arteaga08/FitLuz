import type { EventStatus, PaymentStatus } from '@app/shared';
import type { AppointmentLifecycle, RescheduleInput } from '../services/appointmentLifecycle';
import type { CalendarEventCreateInput, CalendarEventService, CalendarEventUpdateInput } from '../services/calendarEventService';
import { asyncHandler } from '../utils/asyncHandler';
import { getActor } from '../utils/requestActor';
import { sendResponse } from '../utils/sendResponse';

type CalendarEventControllerDeps = { calendarEventService: CalendarEventService; appointmentLifecycle: AppointmentLifecycle };
type RangeQuery = { from: string; to: string; kind?: 'appointment' | 'task'; patientId?: string };

const createCalendarEventController = ({ calendarEventService, appointmentLifecycle }: CalendarEventControllerDeps) => ({
  list: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Agenda cargada.', data: await calendarEventService.listRange(req.query as RangeQuery) });
  }),
  create: asyncHandler(async (req, res) => {
    const input = req.body as CalendarEventCreateInput;
    const data = await calendarEventService.create(input, getActor(req));
    sendResponse(res, { statusCode: 201, message: input.kind === 'task' ? 'Tarea creada.' : 'Cita creada.', data });
  }),
  get: asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Evento cargado.', data: await calendarEventService.get(String(req.params.id)) });
  }),
  update: asyncHandler(async (req, res) => {
    const data = await calendarEventService.update(String(req.params.id), req.body as CalendarEventUpdateInput, getActor(req));
    sendResponse(res, { message: 'Evento guardado.', data });
  }),
  remove: asyncHandler(async (req, res) => {
    await calendarEventService.remove(String(req.params.id), getActor(req));
    sendResponse(res, { message: 'Evento eliminado.' });
  }),
  changeStatus: asyncHandler(async (req, res) => {
    const { status } = req.body as { status: EventStatus };
    sendResponse(res, { message: 'Estado actualizado.', data: await appointmentLifecycle.changeStatus(String(req.params.id), status, getActor(req)) });
  }),
  reschedule: asyncHandler(async (req, res) => {
    const data = await appointmentLifecycle.reschedule(String(req.params.id), req.body as RescheduleInput, getActor(req));
    sendResponse(res, { message: 'Cita reagendada.', data });
  }),
  markPayment: asyncHandler(async (req, res) => {
    const { status } = req.body as { status: PaymentStatus };
    sendResponse(res, { message: 'Cobro actualizado.', data: await appointmentLifecycle.markPayment(String(req.params.id), status, getActor(req)) });
  }),
  listForPatient: asyncHandler(async (req, res) => {
    const { items, meta } = await calendarEventService.listForPatient(String(req.params.id), req.query as Record<string, unknown>);
    sendResponse(res, { message: 'Historial cargado.', data: items, meta });
  }),
});

export { createCalendarEventController };
