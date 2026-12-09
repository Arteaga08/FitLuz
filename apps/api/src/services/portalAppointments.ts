import type { AppointmentStatus, PortalAppointment } from '@app/shared';
import { CalendarEvent } from '../models/CalendarEvent';
import { CalendarLabel } from '../models/CalendarLabel';

// Never the title or notes (they are not even read, let alone decrypted) nor anything about money.
const PATIENT_FIELDS = 'startAt endAt allDay status labelId -_id';

const findOne = async (filter: Record<string, unknown>, direction: 1 | -1): Promise<PortalAppointment | null> => {
  const event = await CalendarEvent.findOne({ ...filter, kind: 'appointment' })
    .sort({ startAt: direction })
    .select(PATIENT_FIELDS)
    .lean();
  if (!event) return null;
  const label = await CalendarLabel.findById(event.labelId).select('name').lean();
  return {
    startAt: event.startAt.toISOString(),
    endAt: event.endAt?.toISOString() ?? null,
    allDay: event.allDay,
    labelName: label?.name ?? null,
    status: event.status as AppointmentStatus,
  };
};

// The next one still to happen, and the last consultation that did happen.
const findPortalAppointments = async (patientId: string, now: Date) => {
  const [nextAppointment, lastAppointment] = await Promise.all([
    findOne({ patientId, startAt: { $gte: now }, status: { $nin: ['cancelled', 'no_show', 'attended'] } }, 1),
    findOne({ patientId, status: 'attended' }, -1),
  ]);
  return { nextAppointment, lastAppointment };
};

export { findPortalAppointments };
