import type { DietContent, PlanDetail, RoutineExercise, Weekday } from '@app/shared';
import { formatCalendarDay, parseCalendarDay } from '../../utils/calendarDay';
import { EMPTY_VALUE, WEEKDAY_LABELS, WEEKDAY_ORDER, formatDay } from '../../utils/pdfFormat';
import { weekRange, weekdayOf } from '../../utils/planWeeks';
import type { PdfTable } from './types';

// table null = rest day.
type SessionView = { heading: string; table: PdfTable | null };
type RoutineView = { baseWeek: SessionView[]; overrides: SessionView[] };
type MealView = { name: string; items: string[]; notes: string };
type DietView = { days: { heading: string; meals: MealView[] }[]; notes: string };

const EXERCISE_COLUMNS = ['Ejercicio', 'Series', 'Reps', 'Carga', 'Descanso', 'Notas'];
const DAY_MS = 24 * 60 * 60 * 1000;

const byWeekday = (a: { weekday: Weekday }, b: { weekday: Weekday }): number =>
  WEEKDAY_ORDER.indexOf(a.weekday) - WEEKDAY_ORDER.indexOf(b.weekday);

const exerciseTable = (exercises: readonly RoutineExercise[]): PdfTable => ({
  columns: EXERCISE_COLUMNS,
  rows: exercises.map((exercise) => [
    `${exercise.nameSnapshot}\n${exercise.categoryNameSnapshot} · ${exercise.equipmentNameSnapshot}`,
    String(exercise.sets),
    exercise.reps || EMPTY_VALUE,
    exercise.load || EMPTY_VALUE,
    exercise.rest || EMPTY_VALUE,
    exercise.notes || EMPTY_VALUE,
  ]),
});

// The real date of an exception: the day of that week that falls on that weekday.
const overrideDate = (plan: PlanDetail, weekNumber: number, weekday: Weekday): string | null => {
  const range = weekRange(parseCalendarDay(plan.startDate) as Date, parseCalendarDay(plan.endDate) as Date, weekNumber);
  if (!range) return null;
  for (let time = range.start.getTime(); time <= range.end.getTime(); time += DAY_MS) {
    const date = new Date(time);
    if (weekdayOf(date) === weekday) return formatCalendarDay(date);
  }
  return null;
};

const buildRoutineView = (plan: PlanDetail): RoutineView => ({
  baseWeek: [...plan.routine.baseWeek].sort(byWeekday).map((day) => ({
    heading: [WEEKDAY_LABELS[day.weekday], day.title].filter(Boolean).join(' · '),
    table: exerciseTable(day.exercises),
  })),
  overrides: [...plan.routine.overrides]
    .sort((a, b) => a.weekNumber - b.weekNumber || byWeekday(a, b))
    .map(({ weekNumber, weekday, session }) => {
      const date = overrideDate(plan, weekNumber, weekday);
      const when = [WEEKDAY_LABELS[weekday], date ? formatDay(date) : ''].filter(Boolean).join(' ');
      const title = session ? session.title : 'Descanso';
      return {
        heading: [`Semana ${weekNumber}`, when, title].filter(Boolean).join(' · '),
        table: session ? exerciseTable(session.exercises) : null,
      };
    }),
});

const buildDietView = (diet: DietContent): DietView | null => {
  if (diet.days.length === 0 && !diet.notes) return null;
  return {
    days: [...diet.days].sort(byWeekday).map((day) => ({
      heading: WEEKDAY_LABELS[day.weekday],
      meals: day.meals.map((meal) => ({
        name: meal.name,
        items: meal.items.map((item) => [item.foodName, item.portion].filter(Boolean).join(': ')),
        notes: meal.notes,
      })),
    })),
    notes: diet.notes,
  };
};

export { buildDietView, buildRoutineView };
export type { DietView, RoutineView, SessionView };
