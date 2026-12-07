import { DEFAULT_DIGEST_HOUR, DEFAULT_LEAD_MINUTES } from '../config/reminders';
import { CalendarLabel } from '../models/CalendarLabel';
import { Patient } from '../models/Patient';
import { Settings } from '../models/Settings';
import type { NoticeItem } from './reminderMessages';
import { SINGLETON } from './settingsStore';

type IdLike = { toString: () => string };
type NoticeEvent = { labelId: IdLike; patientId?: IdLike | null | undefined; startAt: Date; allDay: boolean };
type NoticePatient = { firstName: string; phone: string };
type Notice = { item: NoticeItem; patient: NoticePatient | null };

// What the notices need from an event. `content` is deliberately absent: reminders never decrypt anything.
const NOTICE_EVENT_FIELDS = 'kind labelId patientId startAt allDay status';

const getReminderSettings = async () => {
  const settings = await Settings.findOne(SINGLETON).lean();
  return {
    dailyDigestHour: settings?.dailyDigestHour ?? DEFAULT_DIGEST_HOUR,
    appointmentLeadMinutes: settings?.appointmentLeadMinutes ?? DEFAULT_LEAD_MINUTES,
    waMessageTemplate: settings?.waMessageTemplate ?? '',
    clinicName: settings?.clinicName ?? '',
  };
};

// null when the event points to a patient that no longer exists: it must not be announced.
const loadNotice = async (event: NoticeEvent): Promise<Notice | null> => {
  const [label, patient] = await Promise.all([
    CalendarLabel.findById(event.labelId.toString()).select('name').lean(),
    event.patientId ? Patient.findById(event.patientId.toString()).select('firstName lastName phone').lean() : null,
  ]);
  if (event.patientId && !patient) return null;
  return {
    item: {
      startAt: event.startAt,
      allDay: event.allDay,
      patientName: patient ? `${patient.firstName} ${patient.lastName}` : null,
      labelName: label?.name ?? '',
    },
    patient: patient ? { firstName: patient.firstName, phone: patient.phone } : null,
  };
};

export { NOTICE_EVENT_FIELDS, getReminderSettings, loadNotice };
export type { Notice };
