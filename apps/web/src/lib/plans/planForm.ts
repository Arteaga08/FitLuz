import { addDays } from '@/lib/dates/calendar';
import { PLAN_MAX_DAYS } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';

type PlanForm = { title: string; startDate: string; endDate: string };
type PlanFormErrors = Partial<Record<keyof PlanForm, string>>;

const DEFAULT_DAYS = 28;

// Both ends count, as in the API.
const lastDay = (startDate: string, days: number = PLAN_MAX_DAYS) => addDays(startDate, days - 1);

const defaultPlanForm = (today: string, title = ''): PlanForm => ({
  title,
  startDate: today,
  endDate: lastDay(today, DEFAULT_DAYS),
});

const validatePlanForm = ({ title, startDate, endDate }: PlanForm): PlanFormErrors => {
  const text = messages.plans.form.errors;
  const errors: PlanFormErrors = {};
  if (!title.trim()) errors.title = text.title;
  if (endDate < startDate) errors.endDate = text.order;
  else if (endDate > lastDay(startDate)) errors.endDate = text.tooLong;
  return errors;
};

export { defaultPlanForm, lastDay, validatePlanForm };
export type { PlanForm, PlanFormErrors };
