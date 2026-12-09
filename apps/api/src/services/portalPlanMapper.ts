import type { PlanContent, PortalPlanDto, RoutineOverride } from '@app/shared';
import { formatCalendarDay } from '../utils/calendarDay';
import { toDietDays, toRoutineDays, toRoutineExercises } from './planMapper';

type PlanHeader = { title: string; startDate: Date; endDate: Date };

const toOverride = ({ weekNumber, weekday, session }: RoutineOverride): RoutineOverride => ({
  weekNumber,
  weekday,
  session: session ? { title: session.title, exercises: toRoutineExercises(session.exercises) } : null,
});

// What the patient receives is picked field by field: nothing else stored in the plan can travel with it.
const toPortalPlan = (plan: PlanHeader, { routine, diet }: PlanContent): PortalPlanDto => ({
  title: plan.title,
  startDate: formatCalendarDay(plan.startDate),
  endDate: formatCalendarDay(plan.endDate),
  diet: { days: toDietDays(diet.days), notes: diet.notes },
  routine: { baseWeek: toRoutineDays(routine.baseWeek), overrides: routine.overrides.map(toOverride) },
});

export { toPortalPlan };
