import type { CalendarEventDto } from '@app/shared';
import { zonedParts } from '@/lib/dates/zonedTime';

const ROW_MINUTES = 30;
const FIRST_ROW = (7 * 60) / ROW_MINUTES;
const LAST_ROW = (20 * 60 + 30) / ROW_MINUTES;
const MONTH_VISIBLE = 2;

const rowOf = (event: CalendarEventDto) => {
  const [hour = 0, minute = 0] = zonedParts(event.startAt).time.split(':').map(Number);
  return Math.floor((hour * 60 + minute) / ROW_MINUTES);
};

const rowLabel = (row: number) =>
  `${String(Math.floor((row * ROW_MINUTES) / 60)).padStart(2, '0')}:${String((row * ROW_MINUTES) % 60).padStart(2, '0')}`;

// Events arrive sorted by start, and keep that order in every cell. No heights proportional to the duration.
const gridLayout = (events: CalendarEventDto[], days: string[]) => {
  const shown = events.filter((event) => days.includes(event.date));
  const timed = shown.filter((event) => !event.allDay).map((event) => ({ event, row: rowOf(event) }));
  const first = Math.min(FIRST_ROW, ...timed.map(({ row }) => row));
  const last = Math.max(LAST_ROW, ...timed.map(({ row }) => row));

  return {
    /** "07:00", "07:30"… */
    rows: Array.from({ length: last - first + 1 }, (_, index) => rowLabel(first + index)),
    allDay: (day: string) => shown.filter((event) => event.allDay && event.date === day),
    at: (day: string, time: string) =>
      timed.filter((item) => rowLabel(item.row) === time && item.event.date === day).map(({ event }) => event),
  };
};

const monthCell = (events: CalendarEventDto[], day: string) => {
  const list = events.filter((event) => event.date === day);
  const visible = list.slice(0, MONTH_VISIBLE);
  return { visible, total: list.length, more: list.length - visible.length };
};

export { gridLayout, monthCell };
