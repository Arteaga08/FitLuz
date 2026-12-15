import type { DietContent, PlanDetail, RoutineExercise, RoutineOverride, RoutineSet, Weekday } from '@app/shared';
import type { DietDraft } from './dietDraft';
import type { ExerciseDraft, RoutineDraft } from './routineDraft';
import { WEEKDAYS } from './weekdays';

type PlanDraft = {
  title: string;
  startDate: string;
  endDate: string;
  routine: RoutineDraft;
  /** Exceptions by week: the web does not edit them, it only gives them back. */
  overrides: RoutineOverride[];
  diet: DietDraft;
};

type ExerciseInput = { exerciseId: string; series: RoutineSet[]; rest: number | null; notes: string };
type SessionInput = { title: string; exercises: ExerciseInput[] };
type PlanChanges = {
  title: string;
  startDate: string;
  endDate: string;
  routine: {
    baseWeek: (SessionInput & { weekday: Weekday })[];
    overrides: { weekNumber: number; weekday: Weekday; session: SessionInput | null }[];
  };
  diet: DietContent;
};

const fromExercise = (exercise: RoutineExercise): ExerciseDraft => ({
  exerciseId: exercise.exerciseId,
  name: exercise.nameSnapshot,
  measure: exercise.measure,
  series: exercise.series.map((set) => ({ ...set })),
  rest: exercise.rest === null ? '' : String(exercise.rest),
  notes: exercise.notes,
});

const toPlanDraft = (plan: PlanDetail): PlanDraft => ({
  title: plan.title,
  startDate: plan.startDate,
  endDate: plan.endDate,
  routine: Object.fromEntries(
    plan.routine.baseWeek.map((day) => [day.weekday, { title: day.title, exercises: day.exercises.map(fromExercise) }]),
  ),
  overrides: plan.routine.overrides,
  diet: {
    days: Object.fromEntries(plan.diet.days.map((day) => [day.weekday, { meals: structuredClone(day.meals) }])),
    notes: plan.diet.notes,
  },
});

// The API copies the names from the library, so only the id goes back.
const toExerciseInput = ({ exerciseId, series, rest, notes }: ExerciseDraft): ExerciseInput => ({
  exerciseId,
  series,
  rest: rest === '' ? null : Number(rest),
  notes,
});

const toOverride = ({ weekNumber, weekday, session }: RoutineOverride) => ({
  weekNumber,
  weekday,
  session: session && { title: session.title, exercises: session.exercises.map((item) => toExerciseInput(fromExercise(item))) },
});

// Rows added and never written are not worth an error: they are left out.
const toDietDays = ({ days }: DietDraft): DietContent['days'] =>
  WEEKDAYS.flatMap((weekday) => {
    const meals = (days[weekday]?.meals ?? [])
      .map((meal) => ({ ...meal, items: meal.items.filter((item) => item.foodName.trim() || item.portion.trim()) }))
      .filter((meal) => meal.name.trim() || meal.dish?.trim() || meal.notes.trim() || meal.items.length);
    return meals.length ? [{ weekday, meals }] : [];
  });

const toPlanChanges = (draft: PlanDraft): PlanChanges => ({
  title: draft.title.trim(),
  startDate: draft.startDate,
  endDate: draft.endDate,
  routine: {
    baseWeek: WEEKDAYS.flatMap((weekday) => {
      const session = draft.routine[weekday];
      if (!session || (!session.title.trim() && !session.exercises.length)) return [];
      return [{ weekday, title: session.title, exercises: session.exercises.map(toExerciseInput) }];
    }),
    overrides: draft.overrides.map(toOverride),
  },
  diet: { days: toDietDays(draft.diet), notes: draft.diet.notes },
});

export { toPlanChanges, toPlanDraft };
export type { PlanChanges, PlanDraft };
