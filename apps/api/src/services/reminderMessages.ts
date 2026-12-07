import { formatLocalTime } from '../utils/localDateTime';

// Everything a notice may say about an event. No title and no notes, on purpose: they can hold health data.
type NoticeItem = { startAt: Date; allDay: boolean; patientName: string | null; labelName: string };

const line = ({ startAt, allDay, patientName, labelName }: NoticeItem): string =>
  [allDay ? 'Todo el día' : formatLocalTime(startAt), patientName, labelName].filter(Boolean).join(' · ');

const PATIENT_REMINDER_HEADINGS = {
  day_before: 'Su cita es mañana. Envíale el recordatorio:',
  two_hours: 'Su cita es en 2 horas. Envíale el recordatorio:',
} as const;

const digestMessage = (items: readonly NoticeItem[]): string =>
  items.length === 0 ? 'Hoy no tienes citas ni pendientes.' : ['Tu agenda de hoy:', ...items.map(line)].join('\n');

const leadMessage = (item: NoticeItem): string => `Tu próxima cita:\n${line(item)}`;

const taskMessage = (item: NoticeItem): string => `Tienes un pendiente:\n${line(item)}`;

const patientReminderMessage = (item: NoticeItem, rule: keyof typeof PATIENT_REMINDER_HEADINGS): string =>
  `${PATIENT_REMINDER_HEADINGS[rule]}\n${line(item)}`;

export { digestMessage, leadMessage, patientReminderMessage, taskMessage };
export type { NoticeItem };
