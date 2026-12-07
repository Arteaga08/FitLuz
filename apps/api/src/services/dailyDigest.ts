import { APP_TIMEZONE } from '../config/tracking';
import type { NotifierPort } from '../integrations/notifier/notifierPort';
import { CalendarEvent } from '../models/CalendarEvent';
import { DigestRun } from '../models/DigestRun';
import { todayInZone } from '../utils/calendarDay';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { isDigestDue } from '../utils/reminderWindows';
import { addCalendarDays, zonedDayStartUtc } from '../utils/zonedTime';
import { NOTICE_EVENT_FIELDS, getReminderSettings, loadNotice } from './reminderData';
import { digestMessage } from './reminderMessages';
import type { TelegramLinkService } from './telegramLinkService';

type DailyDigestDeps = {
  links: Pick<TelegramLinkService, 'getChatId' | 'unlink'>;
  notifier: NotifierPort;
};

const buildDigest = async (day: string): Promise<string> => {
  const events = await CalendarEvent.find({
    startAt: { $gte: zonedDayStartUtc(day, APP_TIMEZONE), $lt: zonedDayStartUtc(addCalendarDays(day, 1), APP_TIMEZONE) },
    $or: [
      { kind: 'appointment', status: { $ne: 'cancelled' } },
      { kind: 'task', status: 'open' },
    ],
  })
    .select(NOTICE_EVENT_FIELDS)
    .sort({ startAt: 1, _id: 1 })
    .lean();
  const notices = await Promise.all(events.map(loadNotice));
  return digestMessage(notices.flatMap((notice) => (notice ? [notice.item] : [])));
};

// Inserting the run is the claim: the unique day lets only one tick send it.
const claimDay = async (day: string): Promise<boolean> => {
  try {
    await DigestRun.create({ day });
    return true;
  } catch (error) {
    if (isDuplicateKeyError(error)) return false;
    throw error;
  }
};

const createDailyDigest = ({ links, notifier }: DailyDigestDeps) => {
  const runTick = async (now: Date): Promise<void> => {
    const chatId = await links.getChatId();
    if (!chatId) return;
    const { dailyDigestHour } = await getReminderSettings();
    if (!isDigestDue(now, dailyDigestHour)) return;
    const day = todayInZone(now, APP_TIMEZONE);
    if (!(await claimDay(day))) return;
    let delivered = false;
    try {
      const outcome = await notifier.send(chatId, await buildDigest(day));
      if (!outcome.ok && outcome.reason === 'blocked') await links.unlink('blocked', { chatId });
      delivered = outcome.ok || outcome.reason === 'blocked';
    } finally {
      // Anything that can be retried frees the day for the next tick.
      if (!delivered) await DigestRun.deleteOne({ day });
    }
  };

  return { runTick };
};

type DailyDigest = ReturnType<typeof createDailyDigest>;

export { createDailyDigest };
export type { DailyDigest };
