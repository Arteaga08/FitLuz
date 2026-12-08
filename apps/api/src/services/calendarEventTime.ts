import { APPOINTMENT_MAX_MINUTES, APPOINTMENT_MIN_MINUTES } from '../config/calendar';
import { APP_TIMEZONE } from '../config/tracking';
import { AppError } from '../utils/AppError';
import { todayInZone } from '../utils/calendarDay';
import { zonedDayStartUtc } from '../utils/zonedTime';

type TimeWindow = { startAt: Date; endAt: Date };
type TaskTime = { startAt: Date; endAt: null; allDay: boolean };

const EARLIEST_START = new Date('2000-01-01T00:00:00.000Z');
const MAX_YEARS_AHEAD = 2;
const BAD_DATE_MESSAGE = 'Revisa la fecha y la hora.';
const OUT_OF_RANGE_MESSAGE = 'La fecha debe estar entre el año 2000 y los próximos 2 años.';
const DURATION_MESSAGE = 'La cita debe durar entre 5 minutos y 8 horas.';
const PAST_DAY_MESSAGE = 'No puedes agendar en una fecha que ya pasó.';
const TASK_TIME_MESSAGE = 'Indica el día o la hora de la tarea, no ambos.';

const parseInstant = (input: string | undefined): Date => {
  const date = input === undefined ? null : new Date(input);
  if (!date || Number.isNaN(date.getTime())) throw new AppError(BAD_DATE_MESSAGE, 400);
  return date;
};

// startAt must sit between 2000-01-01 and two years from now.
const assertStartInRange = (startAt: Date, now: Date): void => {
  const latest = new Date(now);
  latest.setUTCFullYear(latest.getUTCFullYear() + MAX_YEARS_AHEAD);
  if (startAt < EARLIEST_START || startAt > latest) throw new AppError(OUT_OF_RANGE_MESSAGE, 400);
};

// Past days are read-only for scheduling. Earlier today is fine: a walk-in visit is noted after it started.
// Only for a new or moved date: what already happened keeps its status and payment actions.
const assertNotPastDay = (startAt: Date, now: Date): void => {
  if (todayInZone(startAt, APP_TIMEZONE) < todayInZone(now, APP_TIMEZONE)) throw new AppError(PAST_DAY_MESSAGE, 400);
};

// An appointment needs both ends, and lasts from 5 minutes to 8 hours.
const buildAppointmentWindow = (startInput: string | undefined, endInput: string | undefined, now: Date): TimeWindow => {
  const startAt = parseInstant(startInput);
  const endAt = parseInstant(endInput);
  assertStartInRange(startAt, now);
  const minutes = (endAt.getTime() - startAt.getTime()) / 60_000;
  if (minutes < APPOINTMENT_MIN_MINUTES || minutes > APPOINTMENT_MAX_MINUTES) throw new AppError(DURATION_MESSAGE, 400);
  return { startAt, endAt };
};

// A task has either a day (all day: midnight of that day in the app time zone) or an instant. Never an end.
const buildTaskTime = (input: { date?: string | undefined; startAt?: string | undefined }, now: Date): TaskTime => {
  if ((input.date === undefined) === (input.startAt === undefined)) throw new AppError(TASK_TIME_MESSAGE, 400);
  if (input.date !== undefined) {
    const startAt = zonedDayStartUtc(input.date, APP_TIMEZONE);
    if (!startAt) throw new AppError(BAD_DATE_MESSAGE, 400);
    assertStartInRange(startAt, now);
    return { startAt, endAt: null, allDay: true };
  }
  const startAt = parseInstant(input.startAt);
  assertStartInRange(startAt, now);
  return { startAt, endAt: null, allDay: false };
};

export { assertNotPastDay, buildAppointmentWindow, buildTaskTime };
export type { TaskTime, TimeWindow };
