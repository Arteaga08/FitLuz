import type { CalendarEventDto } from '@app/shared';
import { toZonedInstant, zonedParts } from '@/lib/dates/zonedTime';

// From what the forms hold to the bodies of POST and PATCH. An empty time means "all day" (tasks only).
const FIRST_MINUTE = 6 * 60;
const LAST_MINUTE = 22 * 60;
const STEP = 15;
const DURATIONS = [30, 45, 60, 90, 120] as const;
const DEFAULT_MINUTES = 60;
const MAX_CENTS = 100_000_000;
// A comma is only a thousands separator: "700,50" is refused instead of read as 70,050.
const PESOS = /^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/;

type AppointmentFields = { patientId: string; labelId: string; day: string; time: string; minutes: number; fee: string | null };
type TaskFields = { title: string; patientId: string | null; labelId: string; day: string; time: string };

type NewEventBody =
  | { kind: 'appointment'; patientId: string; labelId: string; startAt: string; endAt: string; feeCents?: number }
  | { kind: 'task'; title: string; labelId: string; patientId?: string; date?: string; startAt?: string };
type EventChanges = { labelId?: string; title?: string; feeCents?: number; date?: string; startAt?: string };

const pesosToCents = (text: string): number | null => {
  const clean = text.trim().replace(/^\$\s*/, '');
  if (!PESOS.test(clean)) return null;
  const cents = Math.round(Number(clean.replaceAll(',', '')) * 100);
  return cents <= MAX_CENTS ? cents : null;
};

const centsToPesos = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Every quarter hour of a working day, plus the current time when it is not one of them. */
const timeOptions = (current = '') => {
  const list = Array.from({ length: (LAST_MINUTE - FIRST_MINUTE) / STEP + 1 }, (_, index) => clock(FIRST_MINUTE + index * STEP));
  return current && !list.includes(current) ? [...list, current].sort() : list;
};

const endOf = (startAt: string, minutes: number) => {
  const { day, time } = zonedParts(new Date(Date.parse(startAt) + minutes * 60_000));
  return toZonedInstant(day, time);
};

const newAppointmentBody = ({ patientId, labelId, day, time, minutes, fee }: AppointmentFields) => {
  const startAt = toZonedInstant(day, time);
  const feeCents = fee === null ? null : pesosToCents(fee);
  return {
    kind: 'appointment' as const,
    patientId,
    labelId,
    startAt,
    endAt: endOf(startAt, minutes),
    ...(feeCents === null ? {} : { feeCents }),
  };
};

/** The new time of an appointment: it lasts what it lasted. */
const rescheduleBody = (event: CalendarEventDto, day: string, time: string) => {
  const startAt = toZonedInstant(day, time);
  const minutes = event.endAt ? (Date.parse(event.endAt) - Date.parse(event.startAt)) / 60_000 : DEFAULT_MINUTES;
  return { startAt, endAt: endOf(startAt, minutes) };
};

const whenOf = (day: string, time: string) => (time ? { startAt: toZonedInstant(day, time) } : { date: day });

const newTaskBody = ({ title, patientId, labelId, day, time }: TaskFields) => ({
  kind: 'task' as const,
  title: title.trim(),
  labelId,
  ...(patientId ? { patientId } : {}),
  ...whenOf(day, time),
});

/** The day and time of a stored event, as the form writes them. */
const formWhen = (event: CalendarEventDto) => ({
  day: event.date,
  time: event.allDay ? '' : zonedParts(event.startAt).time,
});

const taskChanges = (event: CalendarEventDto, { title, labelId, day, time }: Omit<TaskFields, 'patientId'>): EventChanges => {
  const before = formWhen(event);
  return {
    ...(title.trim() === event.title ? {} : { title: title.trim() }),
    ...(labelId === event.labelId ? {} : { labelId }),
    ...(day === before.day && time === before.time ? {} : whenOf(day, time)),
  };
};

const appointmentChanges = (event: CalendarEventDto, { labelId, fee }: { labelId: string; fee: string }): EventChanges => {
  const feeCents = pesosToCents(fee);
  return {
    ...(labelId === event.labelId ? {} : { labelId }),
    ...(feeCents === null || feeCents === event.feeCents ? {} : { feeCents }),
  };
};

export {
  appointmentChanges,
  centsToPesos,
  DEFAULT_MINUTES,
  DURATIONS,
  formWhen,
  newAppointmentBody,
  newTaskBody,
  pesosToCents,
  rescheduleBody,
  taskChanges,
  timeOptions,
};
export type { AppointmentFields, EventChanges, NewEventBody, TaskFields };
