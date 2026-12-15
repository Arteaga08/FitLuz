import type { DietContent, DietDay, PlanDetail, RoutineDay, RoutineExercise, RoutineOverride, RoutineSet, Weekday } from '@app/shared';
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

// A base week or a diet, from a plan or from a template: both are shaped the same.
const toRoutineDraft = (baseWeek: RoutineDay[]): RoutineDraft =>
  Object.fromEntries(baseWeek.map((day) => [day.weekday, { title: day.title, exercises: day.exercises.map(fromExercise) }]));

const toDietDraft = (days: DietDay[], notes: string): DietDraft => ({
  days: Object.fromEntries(days.map((day) => [day.weekday, { meals: structuredClone(day.meals) }])),
  notes,
});

const toPlanDraft = (plan: PlanDetail): PlanDraft => ({
  title: plan.title,
  startDate: plan.startDate,
  endDate: plan.endDate,
  routine: toRoutineDraft(plan.routine.baseWeek),
  overrides: plan.routine.overrides,
  diet: toDietDraft(plan.diet.days, plan.diet.notes),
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

const toBaseWeek = (routine: RoutineDraft): PlanChanges['routine']['baseWeek'] =>
  WEEKDAYS.flatMap((weekday) => {
    const session = routine[weekday];
    if (!session || (!session.title.trim() && !session.exercises.length)) return [];
    return [{ weekday, title: session.title, exercises: session.exercises.map(toExerciseInput) }];
  });

const toDietContent = (diet: DietDraft): DietContent => ({ days: toDietDays(diet), notes: diet.notes });

const toPlanChanges = (draft: PlanDraft): PlanChanges => ({
  title: draft.title.trim(),
  startDate: draft.startDate,
  endDate: draft.endDate,
  routine: { baseWeek: toBaseWeek(draft.routine), overrides: draft.overrides.map(toOverride) },
  diet: toDietContent(draft.diet),
});

export { toBaseWeek, toDietContent, toDietDraft, toPlanChanges, toPlanDraft, toRoutineDraft };
export type { PlanChanges, PlanDraft };
