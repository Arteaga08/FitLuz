import type { PlanSummary } from '@app/shared';
import { formatCalendarDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

/** "16 de noviembre al 12 de diciembre". */
const planRange = ({ startDate, endDate }: PlanSummary) =>
  messages.plans.range(formatCalendarDayMonth(startDate), formatCalendarDayMonth(endDate));

export { planRange };
