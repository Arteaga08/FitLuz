import type { CalendarEventDto, CalendarLabelDto, EventStatus, PaymentStatus, WhatsappLinkDto } from '@app/shared';
import type { EventChanges, NewEventBody } from '@/lib/agenda/eventForm';
import { api } from './client';

const one = (id: string) => `/calendar-events/${encodeURIComponent(id)}`;

const calendarApi = {
  /** Calendar days, both included, at most 62. Sorted by start. */
  events: (from: string, to: string) => api.get<CalendarEventDto[]>(`/calendar-events?${new URLSearchParams({ from, to })}`),
  /** Archived ones too: older events keep their colour. */
  labels: () => api.get<CalendarLabelDto[]>('/calendar-labels?includeArchived=true'),
  create: (body: NewEventBody) => api.post<CalendarEventDto>('/calendar-events', body),
  update: (id: string, changes: EventChanges) => api.patch<CalendarEventDto>(one(id), changes),
  setStatus: (id: string, status: EventStatus) => api.post<CalendarEventDto>(`${one(id)}/status`, { status }),
  reschedule: (id: string, startAt: string, endAt: string) =>
    api.post<CalendarEventDto>(`${one(id)}/reschedule`, { startAt, endAt }),
  setPayment: (id: string, status: PaymentStatus) => api.post<CalendarEventDto>(`${one(id)}/payment`, { status }),
  whatsappLink: (id: string) => api.get<WhatsappLinkDto>(`${one(id)}/whatsapp-link`),
};

export { calendarApi };
