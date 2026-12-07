import { TELEGRAM_MESSAGE_MAX } from '../config/reminders';
import { formatLocalTime } from '../utils/localDateTime';

// Everything a notice may say about an event. No title and no notes, on purpose: they can hold health data.
type NoticeItem = { startAt: Date; allDay: boolean; patientName: string | null; labelName: string };

// Space reserved for the closing "y N más" line.
const OVERFLOW_LINE_ROOM = 20;

const line = ({ startAt, allDay, patientName, labelName }: NoticeItem): string =>
  [allDay ? 'Todo el día' : formatLocalTime(startAt), patientName, labelName].filter(Boolean).join(' · ');

const PATIENT_REMINDER_HEADINGS = {
  day_before: 'Su cita es mañana. Envíale el recordatorio:',
  // No duration: it can go out up to an hour late.
  two_hours: 'Su cita es pronto. Envíale el recordatorio:',
} as const;

// Telegram rejects a longer message, so the whole digest would be lost.
const fitLines = (heading: string, lines: readonly string[]): string => {
  const full = [heading, ...lines].join('\n');
  if (full.length <= TELEGRAM_MESSAGE_MAX) return full;
  const kept = [heading];
  let length = heading.length;
  for (const entry of lines) {
    length += entry.length + 1;
    if (length > TELEGRAM_MESSAGE_MAX - OVERFLOW_LINE_ROOM) break;
    kept.push(entry);
  }
  return [...kept, `y ${lines.length - kept.length + 1} más`].join('\n');
};

const digestMessage = (items: readonly NoticeItem[]): string =>
  items.length === 0 ? 'Hoy no tienes citas ni pendientes.' : fitLines('Tu agenda de hoy:', items.map(line));

const leadMessage = (item: NoticeItem): string => `Tu próxima cita:\n${line(item)}`;

const taskMessage = (item: NoticeItem): string => `Tienes un pendiente:\n${line(item)}`;

const patientReminderMessage = (item: NoticeItem, rule: keyof typeof PATIENT_REMINDER_HEADINGS): string =>
  `${PATIENT_REMINDER_HEADINGS[rule]}\n${line(item)}`;

export { digestMessage, leadMessage, patientReminderMessage, taskMessage };
export type { NoticeItem };
