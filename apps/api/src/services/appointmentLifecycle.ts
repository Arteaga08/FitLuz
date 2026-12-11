import type { CalendarEventDto, EventStatus, PaymentStatus } from '@app/shared';
import { APPOINTMENT_STATUSES, TASK_STATUSES } from '../config/calendar';
import { EMPTY_REMINDERS } from '../config/reminders';
import { CalendarEvent } from '../models/CalendarEvent';
import { AppError } from '../utils/AppError';
import { assertAppointmentTransition, assertTaskTransition, canReschedule } from '../utils/appointmentStatus';
import type { Actor } from '../utils/requestActor';
import { assertNotPastDay, buildAppointmentWindow } from './calendarEventTime';
import type { CalendarEventService } from './calendarEventService';

type AppointmentLifecycleDeps = {
  events: Pick<CalendarEventService, 'findEvent' | 'present' | 'record' | 'sealPortalAccess'>;
  // Injectable so the "already started" rule and paidAt can be tested without touching the clock.
  now?: () => Date;
};

type RescheduleInput = { startAt: string; endAt: string };

const RACE_MESSAGE = 'La cita cambió mientras la editabas; recarga e intenta de nuevo.';
const WRONG_STATUS_MESSAGE = 'Ese estado no corresponde a este tipo de evento.';
const NO_RESCHEDULE_TASK_MESSAGE = 'Las tareas no se reagendan.';
const NO_RESCHEDULE_ATTENDED_MESSAGE = 'Una cita atendida no se puede reagendar.';
const NO_PAYMENT_TASK_MESSAGE = 'Las tareas no llevan cobro.';
const SAME_PAYMENT_MESSAGE = 'El cobro ya está en ese estado.';

const createAppointmentLifecycle = ({ events, now = () => new Date() }: AppointmentLifecycleDeps) => {
  // Every change is conditional on the state that was read: if another request moved it first, nothing is written
  // and the caller gets a 409 instead of a silent overwrite.
  const applyIfUnchanged = async (
    id: string,
    expected: Record<string, unknown>,
    changes: Record<string, unknown>,
  ): Promise<CalendarEventDto> => {
    const updated = await CalendarEvent.findOneAndUpdate({ _id: id, ...expected }, changes, { returnDocument: 'after' });
    if (!updated) throw new AppError(RACE_MESSAGE, 409);
    return events.present(updated);
  };

  const changeStatus = async (id: string, status: EventStatus, actor: Actor): Promise<CalendarEventDto> => {
    const doc = await events.findEvent(id);
    const from = doc.status as EventStatus;
    if (doc.kind === 'task') {
      if (!TASK_STATUSES.includes(status as never)) throw new AppError(WRONG_STATUS_MESSAGE, 400);
      assertTaskTransition(from as never, status as never);
    } else {
      if (!APPOINTMENT_STATUSES.includes(status as never)) throw new AppError(WRONG_STATUS_MESSAGE, 400);
      assertAppointmentTransition(from as never, status as never, { startAt: doc.startAt, now: now() });
    }
    // "Attended" and "no show" were allowed because startAt had passed: a concurrent reschedule must not slip past that.
    const guard = status === 'attended' || status === 'no_show' ? { status: from, startAt: doc.startAt } : { status: from };
    await events.sealPortalAccess(doc);
    const result = await applyIfUnchanged(id, guard, { status });
    await events.record(actor, 'status_changed', id, { from, to: status });
    return result;
  };

  // Same appointment, new date: it goes back to "por confirmar" and every notice can be sent again.
  const reschedule = async (id: string, input: RescheduleInput, actor: Actor): Promise<CalendarEventDto> => {
    const doc = await events.findEvent(id);
    if (doc.kind === 'task') throw new AppError(NO_RESCHEDULE_TASK_MESSAGE, 400);
    if (!canReschedule(doc.status as never)) throw new AppError(NO_RESCHEDULE_ATTENDED_MESSAGE, 409);
    const { startAt, endAt } = buildAppointmentWindow(input.startAt, input.endAt, now());
    assertNotPastDay(startAt, now());
    await events.sealPortalAccess(doc);
    const result = await applyIfUnchanged(
      id,
      { status: doc.status },
      { startAt, endAt, status: 'pending_confirmation', reminder: { ...EMPTY_REMINDERS } },
    );
    await events.record(actor, 'rescheduled', id, { patientId: result.patientId });
    return result;
  };

  // Payments happen outside the app: this only notes whether the fee was collected.
  const markPayment = async (id: string, status: PaymentStatus, actor: Actor): Promise<CalendarEventDto> => {
    const doc = await events.findEvent(id);
    if (doc.kind === 'task') throw new AppError(NO_PAYMENT_TASK_MESSAGE, 400);
    if (doc.paymentStatus === status) throw new AppError(SAME_PAYMENT_MESSAGE, 409);
    const result = await applyIfUnchanged(
      id,
      { paymentStatus: doc.paymentStatus },
      { paymentStatus: status, paidAt: status === 'paid' ? now() : null },
    );
    await events.record(actor, 'payment_marked', id, { paymentStatus: status });
    return result;
  };

  return { changeStatus, reschedule, markPayment };
};

type AppointmentLifecycle = ReturnType<typeof createAppointmentLifecycle>;

export { createAppointmentLifecycle };
export type { AppointmentLifecycle, RescheduleInput };
