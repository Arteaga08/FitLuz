import type { Logger } from '../config/logger';
import { REMINDER_RULES } from '../config/reminders';
import type { ReminderRule } from '../config/reminders';
import type { NotifierPort, SendOptions, SendResult } from '../integrations/notifier/notifierPort';
import { CalendarEvent } from '../models/CalendarEvent';
import { startRangeFor } from '../utils/reminderWindows';
import { buildWhatsappLink } from '../utils/whatsappLink';
import { NOTICE_EVENT_FIELDS, getReminderSettings, loadNotice } from './reminderData';
import type { Notice } from './reminderData';
import { leadMessage, patientReminderMessage, taskMessage } from './reminderMessages';
import type { TelegramLinkService } from './telegramLinkService';

type ReminderJobDeps = {
  links: Pick<TelegramLinkService, 'getChatId' | 'unlink'>;
  notifier: NotifierPort;
  logger: Pick<Logger, 'error'>;
};
type TickResult = { claimed: number; sent: number; released: number; skipped: number };
type ReminderSettings = Awaited<ReturnType<typeof getReminderSettings>>;

type DueEvent = Awaited<ReturnType<typeof dueEvents>>[number];
type TickContext = { now: Date; chatId: string; settings: ReminderSettings; result: TickResult };

const NOTIFIABLE_STATUSES = { appointment: ['pending_confirmation', 'confirmed'], task: ['open'] } as const;
const BUTTON_TEXT = 'Enviar recordatorio';

const compose = (rule: ReminderRule, { item, patient }: Notice, settings: ReminderSettings): { text: string; options: SendOptions } => {
  if (rule.key === 'lead') return { text: leadMessage(item), options: {} };
  if (rule.key === 'task_start') return { text: taskMessage(item), options: {} };
  const url =
    patient &&
    buildWhatsappLink({
      phone: patient.phone,
      template: settings.waMessageTemplate,
      patientFirstName: patient.firstName,
      startAt: item.startAt,
      clinicName: settings.clinicName,
    });
  return { text: patientReminderMessage(item, rule.key), options: url ? { button: { text: BUTTON_TEXT, url } } : {} };
};

const dueEvents = (rule: ReminderRule, now: Date, leadMinutes: number) => {
  const { from, to } = startRangeFor(rule, now, leadMinutes);
  return CalendarEvent.find({
    kind: rule.kind,
    startAt: { $gte: from, $lte: to },
    status: { $in: NOTIFIABLE_STATUSES[rule.kind] },
    allDay: false,
    [`reminder.${rule.field}`]: null,
  })
    .select(NOTICE_EVENT_FIELDS)
    .sort({ startAt: 1, _id: 1 })
    .lean();
};

const createReminderJob = ({ links, notifier, logger }: ReminderJobDeps) => {
  const logFailure = (error: unknown, message: string): void =>
    logger.error({ errorName: error instanceof Error ? error.name : 'Unknown' }, message);

  // Claim, send, and free the claim if it can be retried. Returns 'blocked' when there is no one left to notify.
  const notify = async (rule: ReminderRule, event: DueEvent, context: TickContext): Promise<'blocked' | 'done'> => {
    const { now, chatId, settings, result } = context;
    const mark = `reminder.${rule.field}`;
    const notice = await loadNotice(event);
    // The claim repeats startAt and status: an event moved or cancelled since the query is left alone.
    const claimed =
      notice &&
      (await CalendarEvent.findOneAndUpdate(
        { _id: event._id, startAt: event.startAt, status: event.status, [mark]: null },
        { $set: { [mark]: now } },
      ));
    if (!claimed) {
      result.skipped += 1;
      return 'done';
    }
    result.claimed += 1;
    let outcome: SendResult = { ok: false, reason: 'failed' };
    try {
      const { text, options } = compose(rule, notice, settings);
      outcome = await notifier.send(chatId, text, options);
    } catch (error) {
      logFailure(error, 'Reminder send failed');
    }
    if (outcome.ok) {
      result.sent += 1;
    } else if (outcome.reason === 'blocked') {
      await links.unlink('blocked', { chatId });
      return 'blocked';
    } else {
      await CalendarEvent.updateOne({ _id: event._id, [mark]: now }, { $set: { [mark]: null } });
      result.released += 1;
    }
    return 'done';
  };

  const runTick = async (now: Date): Promise<TickResult> => {
    const result: TickResult = { claimed: 0, sent: 0, released: 0, skipped: 0 };
    // Without a chat nothing is claimed: linking within the window still gets the notice.
    const chatId = await links.getChatId();
    if (!chatId) return result;
    const settings = await getReminderSettings();

    for (const rule of REMINDER_RULES) {
      for (const event of await dueEvents(rule, now, settings.appointmentLeadMinutes)) {
        // One broken event must not leave the others without their notice.
        try {
          if ((await notify(rule, event, { now, chatId, settings, result })) === 'blocked') return result;
        } catch (error) {
          logFailure(error, 'Reminder failed');
        }
      }
    }
    return result;
  };

  return { runTick };
};

type ReminderJob = ReturnType<typeof createReminderJob>;

export { createReminderJob };
export type { ReminderJob };
