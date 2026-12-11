import type { AppointmentStatus, CalendarEventDto, CalendarEventKind, PaymentStatus, TaskStatus } from '@app/shared';
import type { ReminderField } from '../config/reminders';
import { APP_TIMEZONE } from '../config/tracking';
import { todayInZone } from '../utils/calendarDay';
import type { EventContent } from './calendarEventCodec';

type IdLike = { toString: () => string };

// Shared by hydrated and lean documents.
type CalendarEventLike = {
  _id: IdLike;
  kind: string;
  labelId: IdLike;
  patientId?: IdLike | null | undefined;
  startAt: Date;
  endAt?: Date | null | undefined;
  allDay: boolean;
  status: string;
  feeCents?: number | null | undefined;
  paymentStatus?: string | null | undefined;
  paidAt?: Date | null | undefined;
  reminder?: Partial<Record<ReminderField, Date | null | undefined>> | null | undefined;
  createdAt: Date;
};

const iso = (date: Date | null | undefined): string | null => (date ? date.toISOString() : null);

// Needs the decrypted content: the document only carries it encrypted.
const toCalendarEventDto = (doc: CalendarEventLike, content: EventContent, patientName: string | null): CalendarEventDto => ({
  id: doc._id.toString(),
  kind: doc.kind as CalendarEventKind,
  labelId: doc.labelId.toString(),
  patientId: doc.patientId?.toString() ?? null,
  patientName,
  title: content.title,
  notes: content.notes,
  startAt: doc.startAt.toISOString(),
  endAt: iso(doc.endAt),
  allDay: doc.allDay,
  // The day it is on the practitioner's calendar, not in UTC.
  date: todayInZone(doc.startAt, APP_TIMEZONE),
  status: doc.status as AppointmentStatus | TaskStatus,
  feeCents: doc.feeCents ?? null,
  paymentStatus: (doc.paymentStatus ?? null) as PaymentStatus | null,
  paidAt: iso(doc.paidAt),
  reminders: {
    dayBeforeSentAt: iso(doc.reminder?.dayBeforeSentAt),
    twoHoursSentAt: iso(doc.reminder?.twoHoursSentAt),
    leadSentAt: iso(doc.reminder?.leadSentAt),
    taskStartSentAt: iso(doc.reminder?.taskStartSentAt),
  },
  createdAt: doc.createdAt.toISOString(),
});

export { toCalendarEventDto };
export type { CalendarEventLike };
