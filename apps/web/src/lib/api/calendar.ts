import type { CalendarEventDto, CalendarLabelDto, EventStatus, PaymentStatus, WhatsappLinkDto } from '@app/shared';
import type { EventChanges, NewEventBody } from '@/lib/agenda/eventForm';
import { api } from './client';

// High enough that every upcoming appointment comes in the first page.
const PATIENT_EVENTS_PAGE = 50;

const one = (id: string) => `/calendar-events/${encodeURIComponent(id)}`;

const calendarApi = {
  /** Calendar days, both included, at most 62. Sorted by start. */
  events: (from: string, to: string) => api.get<CalendarEventDto[]>(`/calendar-events?${new URLSearchParams({ from, to })}`),
  /** Archived ones too: older events keep their colour. */
  labels: () => api.get<CalendarLabelDto[]>('/calendar-labels?includeArchived=true'),
  createLabel: (body: { name: string; color: string }) => api.post<CalendarLabelDto>('/calendar-labels', body),
  updateLabel: (id: string, changes: { name?: string; color?: string; active?: boolean }) =>
    api.patch<CalendarLabelDto>(`/calendar-labels/${encodeURIComponent(id)}`, changes),
  /** Everything of one patient, tasks too, newest first. */
  patientEvents: (patientId: string, page: number) =>
    api.page<CalendarEventDto>(`/patients/${encodeURIComponent(patientId)}/events?page=${page}&limit=${PATIENT_EVENTS_PAGE}`),
  create: (body: NewEventBody) => api.post<CalendarEventDto>('/calendar-events', body),
  update: (id: string, changes: EventChanges) => api.patch<CalendarEventDto>(one(id), changes),
  setStatus: (id: string, status: EventStatus) => api.post<CalendarEventDto>(`${one(id)}/status`, { status }),
  reschedule: (id: string, startAt: string, endAt: string) =>
    api.post<CalendarEventDto>(`${one(id)}/reschedule`, { startAt, endAt }),
  setPayment: (id: string, status: PaymentStatus) => api.post<CalendarEventDto>(`${one(id)}/payment`, { status }),
  whatsappLink: (id: string) => api.get<WhatsappLinkDto>(`${one(id)}/whatsapp-link`),
};

export { calendarApi };
