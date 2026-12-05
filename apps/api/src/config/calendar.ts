import type { AppointmentStatus, PaymentStatus, TaskStatus } from '@app/shared';

// Fixed by design (not environment variables): these are product decisions, not deploy knobs.
const APPOINTMENT_STATUSES: readonly AppointmentStatus[] = ['pending_confirmation', 'confirmed', 'attended', 'cancelled', 'no_show'];
const TASK_STATUSES: readonly TaskStatus[] = ['open', 'done'];
const PAYMENT_STATUSES: readonly PaymentStatus[] = ['paid', 'pending'];

// Wording used in error messages ("No se puede pasar de «X» a «Y»").
const STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending_confirmation: 'Por confirmar',
  confirmed: 'Confirmada',
  attended: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

const EVENT_TITLE_MAX = 120;
const EVENT_NOTES_MAX = 1000;
const LABEL_NAME_MAX = 40;

const APPOINTMENT_MIN_MINUTES = 5;
const APPOINTMENT_MAX_MINUTES = 480;
// A FullCalendar month grid with padding is 42 days.
const RANGE_MAX_DAYS = 62;
const RANGE_MAX_EVENTS = 1000;
const FEE_MAX_CENTS = 100_000_000;

// Neutral palette: the practitioner recolors them. The key is what the seed matches on, so renaming one never
// creates a duplicate.
const DEFAULT_CALENDAR_LABELS = [
  { key: 'first_visit', name: 'Primera consulta', color: '#2563EB' },
  { key: 'follow_up', name: 'Seguimiento', color: '#16A34A' },
  { key: 'update_routine', name: 'Actualizar rutina', color: '#9333EA' },
  { key: 'update_diet', name: 'Actualizar dieta', color: '#EA580C' },
  { key: 'task', name: 'Pendiente', color: '#6B7280' },
] as const;

export {
  APPOINTMENT_MAX_MINUTES,
  APPOINTMENT_MIN_MINUTES,
  APPOINTMENT_STATUSES,
  DEFAULT_CALENDAR_LABELS,
  EVENT_NOTES_MAX,
  EVENT_TITLE_MAX,
  FEE_MAX_CENTS,
  LABEL_NAME_MAX,
  PAYMENT_STATUSES,
  RANGE_MAX_DAYS,
  RANGE_MAX_EVENTS,
  STATUS_LABELS,
  TASK_STATUSES,
};
