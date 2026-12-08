import type { PortalWeekDto } from '@app/shared';
import { APP_TIMEZONE } from '../config/tracking';
import { Plan } from '../models/Plan';
import { AppError } from '../utils/AppError';
import { parseCalendarDay, todayInZone } from '../utils/calendarDay';
import { weekCount } from '../utils/planWeeks';
import type { PlanService } from './planService';

type PortalRoutineDeps = {
  plans: Pick<PlanService, 'resolveWeek'>;
  now?: () => Date;
};

const NO_PLAN_MESSAGE = 'Todavía no tienes una rutina activa.';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// The only part of a plan a patient sees: the routine of their active plan.
const createPortalRoutineService = ({ plans, now = () => new Date() }: PortalRoutineDeps) => {
  const getWeek = async (patientId: string, weekNumber?: number): Promise<PortalWeekDto> => {
    const plan = await Plan.findOne({ patientId, status: 'active' }).select('startDate endDate');
    if (!plan) throw new AppError(NO_PLAN_MESSAGE, 404);
    const today = todayInZone(now(), APP_TIMEZONE);
    const total = weekCount(plan.startDate, plan.endDate);
    const elapsed = (parseCalendarDay(today) as Date).getTime() - plan.startDate.getTime();
    const currentWeek = Math.min(Math.max(Math.floor(elapsed / WEEK_MS) + 1, 1), total);
    return { today, weekCount: total, week: await plans.resolveWeek(plan.id, weekNumber ?? currentWeek) };
  };

  return { getWeek };
};

type PortalRoutineService = ReturnType<typeof createPortalRoutineService>;

export { createPortalRoutineService };
export type { PortalRoutineService };
