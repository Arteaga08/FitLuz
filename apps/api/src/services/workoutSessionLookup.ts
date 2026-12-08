import { Plan } from '../models/Plan';
import { parseCalendarDay } from '../utils/calendarDay';
import type { PlanService } from './planService';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type WorkoutSession = { planId: string; title: string; names: Map<string, string> };

// The routine of the active plan for sessionDay, which must fall in the same plan week as the day being logged.
// Null when there is no such session (no active plan, rest day or another week).
const createWorkoutSessionLookup = ({ plans }: { plans: Pick<PlanService, 'resolveWeek'> }) => {
  const find = async (patientId: string, date: Date, sessionDay: string): Promise<WorkoutSession | null> => {
    const plan = await Plan.findOne({ patientId, status: 'active' }).select('startDate endDate');
    if (!plan) return null;
    const chosen = parseCalendarDay(sessionDay) as Date;
    const weekOf = (day: Date): number | null =>
      day < plan.startDate || day > plan.endDate ? null : Math.floor((day.getTime() - plan.startDate.getTime()) / WEEK_MS) + 1;
    const week = weekOf(chosen);
    if (week === null || week !== weekOf(date)) return null;
    const session = (await plans.resolveWeek(plan.id, week)).days.find((day) => day.date === sessionDay)?.session;
    if (!session) return null;
    return {
      planId: plan.id,
      title: session.title,
      names: new Map(session.exercises.map((exercise) => [exercise.exerciseId, exercise.nameSnapshot])),
    };
  };

  return { find };
};

type WorkoutSessionLookup = ReturnType<typeof createWorkoutSessionLookup>;

export { createWorkoutSessionLookup };
export type { WorkoutSession, WorkoutSessionLookup };
