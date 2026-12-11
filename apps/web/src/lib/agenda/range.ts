import { addDays, addMonths, parts, weekday } from '@/lib/dates/calendar';
import { formatCalendarDayMonth, formatDayTitle, formatMonthTitle } from '@/lib/dates/format';

// The values travel in the address (?vista=), so they are in Spanish.
const AGENDA_VIEWS = ['dia', 'semana', 'mes'] as const;
type AgendaView = (typeof AGENDA_VIEWS)[number];

const MONTH_WEEKS = 6;

const isCalendarDay = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;

const run = (from: string, length: number) => {
  const days = Array.from({ length }, (_, index) => addDays(from, index));
  return { from, to: days[days.length - 1]!, days };
};

const monday = (day: string) => addDays(day, -weekday(day));

/** The days on screen, all asked for in one call (never more than the 62 the API accepts). */
const agendaRange = (view: AgendaView, day: string) => {
  if (view === 'dia') return run(day, 1);
  if (view === 'semana') return run(monday(day), 7);
  return run(monday(`${day.slice(0, 7)}-01`), MONTH_WEEKS * 7);
};

const shiftDay = (view: AgendaView, day: string, step: 1 | -1) => {
  if (view === 'mes') return addMonths(day, step);
  return addDays(day, view === 'semana' ? step * 7 : step);
};

// A date at noon of the computer, so formatting it never changes the day.
const atNoon = (day: string) => {
  const { year, month, day: number } = parts(day);
  return new Date(year, month, number, 12);
};

const agendaTitle = (view: AgendaView, day: string) => {
  if (view === 'dia') return formatDayTitle(atNoon(day));
  if (view === 'mes') return formatMonthTitle(atNoon(day));
  const { from, to } = agendaRange(view, day);
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(parts(from).day) : formatCalendarDayMonth(from);
  return `${start} al ${formatCalendarDayMonth(to)}`;
};

export { AGENDA_VIEWS, agendaRange, agendaTitle, isCalendarDay, shiftDay };
export type { AgendaView };
