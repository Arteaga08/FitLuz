import type { DietContent, DietMeal, PlanDetail, RoutineExercise, RoutineSession, RoutineSet, SetType, Weekday } from '@app/shared';
import { formatCalendarDay, parseCalendarDay } from '../../utils/calendarDay';
import { WEEKDAY_LABELS, WEEKDAY_ORDER, formatDuration, formatRest, formatShortDay, printable } from '../../utils/pdfFormat';
import { weekRange, weekdayOf } from '../../utils/planWeeks';
import { CELL_SIDES, columnWidths, fitRows } from './dietFit';
import { fitRoutine } from './routineFit';
import type { RoutineLayout } from './routineFit';

type ExerciseView = { name: string; equipment: string; volume: string; detail: string; notes: string };
// No exercises = rest day; the title can still say what to do.
type RoutineDayView = { label: string; title: string; exercises: ExerciseView[] };
type RoutineChange = { when: string; summary: string };
type RoutineCalendar = { days: RoutineDayView[]; changes: RoutineChange[] } & RoutineLayout;

type DietCell = { dish?: string; items: string[]; notes: string };
// One row per day, one cell per meal column.
type DietRow = { name: string; weekend: boolean; cells: DietCell[] };
type DietCalendar = { meals: string[]; widths: number[]; rows: (DietRow & { minHeight: number })[]; notes: string; fontSize: number };

const DAY_MS = 24 * 60 * 60 * 1000;
// Rough measure of a diet cell: points taken by one character, and 24 lines fit comfortably on a sheet.
const POINTS_PER_CHAR = 4.7;
const LINES_PER_ROW = 24;

const SET_LABELS: Record<SetType, string> = { warmup: 'aprox.', working: '', failure: 'al fallo', drop: 'drop' };

type SetGroup = RoutineSet & { count: number };

// Equal sets in a row are written once ("3 × 10").
const groupSets = (series: readonly RoutineSet[]): SetGroup[] => {
  const groups: SetGroup[] = [];
  for (const set of series) {
    const last = groups.at(-1);
    if (last && last.type === set.type && last.reps === set.reps && last.load === set.load && last.durationSeconds === set.durationSeconds) last.count += 1;
    else groups.push({ ...set, count: 1 });
  }
  return groups;
};

const groupVolume = ({ count, type, reps, durationSeconds }: SetGroup): string => {
  const label = SET_LABELS[type];
  const head = label ? `${count} ${label}` : `${count}`;
  // A time exercise says how long each set lasts; the others, how many reps.
  if (durationSeconds !== null) return `${head} × ${formatDuration(durationSeconds)}`;
  if (reps) return `${head} × ${printable(reps)}`;
  return label ? head : `${count} series`;
};

const volumeOf = ({ series }: RoutineExercise): string => groupSets(series).map(groupVolume).join(' · ');

// One load for the whole exercise is written once; otherwise one per group, in the same order as the volume.
const loadOf = ({ series }: RoutineExercise): string => {
  const loads = groupSets(series).map((group) => group.load);
  if (new Set(loads).size === 1) return loads[0] ?? '';
  return loads.map((load) => load || '—').join(' · ');
};

const toExerciseView = (exercise: RoutineExercise): ExerciseView => ({
  name: printable(exercise.nameSnapshot),
  equipment: printable(exercise.equipmentNameSnapshot),
  volume: volumeOf(exercise),
  detail: printable([loadOf(exercise), formatRest(exercise.rest)].filter(Boolean).join(' · ')),
  notes: printable(exercise.notes),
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

// An exception is told in one line: it does not get its own calendar.
const summarize = (session: RoutineSession | null): string => {
  if (!session) return 'Descanso';
  const exercises = session.exercises.map((exercise) =>
    [`${exercise.nameSnapshot} ${volumeOf(exercise)}`, loadOf(exercise), exercise.notes].filter(Boolean).join(', '),
  );
  return printable([session.title, exercises.join('; ')].filter(Boolean).join(': ') || 'Descanso');
};

const buildRoutineCalendar = (plan: PlanDetail): RoutineCalendar | null => {
  const { baseWeek, overrides } = plan.routine;
  if (baseWeek.length === 0 && overrides.length === 0) return null;
  const order = (weekday: Weekday): number => WEEKDAY_ORDER.indexOf(weekday);
  const days = WEEKDAY_ORDER.map((weekday) => {
    const day = baseWeek.find((candidate) => candidate.weekday === weekday);
    return {
      label: WEEKDAY_LABELS[weekday],
      title: printable(day?.title ?? ''),
      exercises: (day?.exercises ?? []).map(toExerciseView),
    };
  });
  const changes = [...overrides]
    .sort((a, b) => a.weekNumber - b.weekNumber || order(a.weekday) - order(b.weekday))
    .map(({ weekNumber, weekday, session }) => {
      const date = overrideDate(plan, weekNumber, weekday);
      const day = [WEEKDAY_LABELS[weekday], date ? formatShortDay(date) : ''].filter(Boolean).join(' ');
      return { when: `${day} (semana ${weekNumber})`, summary: summarize(session) };
    });
  return { days, changes, ...fitRoutine(days, changes) };
};

// A meal row is identified by its name and by how many times that name appeared earlier in the same day.
const keyedMeals = (meals: readonly DietMeal[]): { key: string; meal: DietMeal }[] => {
  const seen = new Map<string, number>();
  return meals.map((meal) => {
    const name = meal.name.trim().toLocaleLowerCase('es-MX');
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return { key: `${name}#${count}`, meal };
  });
};

const toCell = (meal: DietMeal | undefined): DietCell => ({
  ...(meal?.dish ? { dish: printable(meal.dish) } : {}),
  items: (meal?.items ?? []).map((item) => printable([item.foodName, item.portion].filter(Boolean).join(', '))),
  notes: printable(meal?.notes ?? ''),
});

// react-pdf cannot split a row of columns reliably, so a huge meal becomes several rows that each fit.
const splitCell = ({ dish, items, notes }: DietCell, charsPerLine: number): DietCell[] => {
  const parts: DietCell[] = [{ ...(dish ? { dish } : {}), items: [], notes: '' }];
  let lines = Math.ceil((dish?.length ?? 0) / charsPerLine);
  const take = (text: string): DietCell => {
    const size = Math.ceil(text.length / charsPerLine);
    if (lines + size > LINES_PER_ROW && lines > 0) {
      parts.push({ items: [], notes: '' });
      lines = 0;
    }
    lines += size;
    return parts[parts.length - 1] as DietCell;
  };
  for (const item of items) take(item).items.push(item);
  if (notes) take(notes).notes = notes;
  return parts;
};

const splitDay = ({ name, weekend, cells }: DietRow, widths: number[]): DietRow[] => {
  const columns = cells.map((cell, index) =>
    splitCell(cell, Math.max(1, Math.floor(((widths[index] as number) - CELL_SIDES) / POINTS_PER_CHAR))),
  );
  const height = Math.max(...columns.map((parts) => parts.length));
  return Array.from({ length: height }, (_, index) => ({
    name: index === 0 ? name : `${name} (sigue)`,
    weekend,
    cells: columns.map((parts) => parts[index] ?? { items: [], notes: '' }),
  }));
};

// Each day keeps its own order: a meal that only some days have goes right after the one that precedes it there.
const buildDietCalendar = (diet: DietContent): DietCalendar | null => {
  if (diet.days.every((day) => day.meals.length === 0) && !diet.notes) return null;
  const week = WEEKDAY_ORDER.map((weekday) => keyedMeals(diet.days.find((day) => day.weekday === weekday)?.meals ?? []));
  const columns: { key: string; name: string }[] = [];
  for (const meals of week) {
    let position = 0;
    for (const { key, meal } of meals) {
      const found = columns.findIndex((column) => column.key === key);
      if (found === -1) columns.splice(position, 0, { key, name: printable(meal.name) });
      position = (found === -1 ? position : found) + 1;
    }
  }
  const notes = printable(diet.notes);
  const days = columns.length
    ? WEEKDAY_ORDER.map((weekday, index) => ({
        name: WEEKDAY_LABELS[weekday],
        weekend: weekday === 'sat' || weekday === 'sun',
        cells: columns.map(({ key }) => toCell(week[index]?.find((candidate) => candidate.key === key)?.meal)),
      }))
    : [];
  const widths = columnWidths(days);
  const rows = days.flatMap((day) => splitDay(day, widths));
  return { meals: columns.map((column) => column.name), widths, notes, ...fitRows(rows, notes, widths) };
};

export { buildDietCalendar, buildRoutineCalendar };
export type { DietCalendar, DietCell, DietRow, ExerciseView, RoutineCalendar, RoutineChange, RoutineDayView };
