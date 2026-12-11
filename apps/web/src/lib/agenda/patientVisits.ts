import type { CalendarEventDto } from '@app/shared';

/** Appointments only, from a list sorted newest first: the next one comes first, and so does the latest past one. */
const splitVisits = (events: readonly CalendarEventDto[], now: Date) => {
  const appointments = events.filter((event) => event.kind === 'appointment');
  const ahead = (event: CalendarEventDto) => Date.parse(event.startAt) > now.getTime();
  return { upcoming: appointments.filter(ahead).reverse(), past: appointments.filter((event) => !ahead(event)) };
};

export { splitVisits };
