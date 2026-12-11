import type { CalendarEventDto } from '@app/shared';
import { zonedParts } from '@/lib/dates/zonedTime';

const FIRST_HOUR = 7;
const LAST_HOUR = 20;
const MONTH_VISIBLE = 2;

const hourOf = (event: CalendarEventDto) => Number(zonedParts(event.startAt).time.slice(0, 2));

// Events arrive sorted by start, and keep that order in every cell. No heights proportional to the duration.
const gridLayout = (events: CalendarEventDto[], days: string[]) => {
  const shown = events.filter((event) => days.includes(event.date));
  const timed = shown.filter((event) => !event.allDay).map((event) => ({ event, hour: hourOf(event) }));
  const first = Math.min(FIRST_HOUR, ...timed.map(({ hour }) => hour));
  const last = Math.max(LAST_HOUR, ...timed.map(({ hour }) => hour));

  return {
    hours: Array.from({ length: last - first + 1 }, (_, index) => first + index),
    allDay: (day: string) => shown.filter((event) => event.allDay && event.date === day),
    at: (day: string, hour: number) =>
      timed.filter((item) => item.hour === hour && item.event.date === day).map(({ event }) => event),
  };
};

const monthCell = (events: CalendarEventDto[], day: string) => {
  const list = events.filter((event) => event.date === day);
  const visible = list.slice(0, MONTH_VISIBLE);
  return { visible, total: list.length, more: list.length - visible.length };
};

export { gridLayout, monthCell };
