import { DEFAULT_CALENDAR_LABELS } from '../config/calendar';
import { CalendarLabel } from '../models/CalendarLabel';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { normalizeText } from '../utils/normalizeText';
import type { AuditService } from './auditService';

type CalendarDefaultsServiceDeps = { audit: Pick<AuditService, 'record'> };
type CalendarSeedResult = { created: number; skipped: number };

const createCalendarDefaultsService = ({ audit }: CalendarDefaultsServiceDeps) => {
  // Never overwrites: a seed key already present (even renamed or archived) is left alone, and a name she already
  // uses herself is reused instead of duplicated.
  const seedOne = async (item: (typeof DEFAULT_CALENDAR_LABELS)[number]): Promise<boolean> => {
    if (await CalendarLabel.exists({ seedKey: item.key })) return false;
    if (await CalendarLabel.exists({ nameKey: normalizeText(item.name) })) return false;
    try {
      await CalendarLabel.create({ name: item.name, color: item.color, seedKey: item.key });
      return true;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
      return false;
    }
  };

  const seed = async (): Promise<CalendarSeedResult> => {
    let created = 0;
    for (const item of DEFAULT_CALENDAR_LABELS) {
      if (await seedOne(item)) created += 1;
    }
    const result = { created, skipped: DEFAULT_CALENDAR_LABELS.length - created };
    // One entry per run, count only.
    await audit.record({ actorType: 'system', action: 'calendar_label.seeded', module: 'calendar', after: { created } });
    return result;
  };

  return { seed };
};

type CalendarDefaultsService = ReturnType<typeof createCalendarDefaultsService>;

export { createCalendarDefaultsService };
export type { CalendarDefaultsService, CalendarSeedResult };
