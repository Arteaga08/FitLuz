import type { AppointmentStatus, CalendarEventDto } from '@app/shared';

// The same table as the API (utils/appointmentStatus.ts): only what it accepts gets a button.
type AppointmentAction = 'confirm' | 'attended' | 'noShow' | 'reschedule' | 'cancel' | 'reconfirm';

const ALLOWED: Record<AppointmentStatus, readonly AppointmentAction[]> = {
  pending_confirmation: ['confirm', 'attended', 'noShow', 'reschedule', 'cancel'],
  confirmed: ['attended', 'noShow', 'reschedule', 'cancel'],
  attended: ['reconfirm'],
  cancelled: ['reconfirm', 'reschedule'],
  no_show: ['reconfirm', 'reschedule'],
};

// These two say the visit already took place.
const NEEDS_STARTED: readonly AppointmentAction[] = ['attended', 'noShow'];

const appointmentActions = (event: CalendarEventDto, now: Date) => {
  const started = Date.parse(event.startAt) <= now.getTime();
  return ALLOWED[event.status as AppointmentStatus].filter((action) => started || !NEEDS_STARTED.includes(action));
};

/** Marking it attended asks "¿Te pagó?" only when there is something left to collect. */
const asksPayment = (event: CalendarEventDto) => (event.feeCents ?? 0) > 0 && event.paymentStatus !== 'paid';

const owesPayment = (event: CalendarEventDto) => event.status === 'attended' && asksPayment(event);

export { appointmentActions, asksPayment, owesPayment };
export type { AppointmentAction };
