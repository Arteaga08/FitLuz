import { zonedParts } from '@/lib/dates/zonedTime';
import { addDays } from '@/lib/dates/calendar';
import { portalApi } from '@/lib/api/portal';
import { useResource } from '@/lib/api/useResource';

/** What the API lets her see of her log: the last thirty days, today included. */
const VISIBLE_DAYS = 30;

/** Every log of the days she can see, newest first. The day is today in the practice, whatever the phone says. */
const useRecentLogs = () => {
  const today = zonedParts(new Date()).day;
  const first = addDays(today, -(VISIBLE_DAYS - 1));
  const logs = useResource(`portal-recent-logs-${today}`, () => portalApi.workoutLogs(first, today));
  return { logs, today, first };
};

export { useRecentLogs };
