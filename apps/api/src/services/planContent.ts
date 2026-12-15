import type { DietContent, DietDay, RoutineContent, RoutineDay, RoutineExercise, RoutineOverride, RoutineSession, SetType, Weekday } from '@app/shared';
import type { Logger } from '../config/logger';
import { PLAN_MAX_DAYS, WEEKDAYS } from '../config/plans';
import { AppError } from '../utils/AppError';
import { parseCalendarDay } from '../utils/calendarDay';
import { normalizeText } from '../utils/normalizeText';
import { totalDays } from '../utils/planWeeks';
import type { ExerciseService, ExerciseSnapshot } from './exerciseService';
import type { FoodInput, FoodService } from './foodService';

type SetInput = { type: SetType; reps?: string; load?: string; durationSeconds?: number | null };
type ExerciseInput = { exerciseId: string; series: SetInput[]; rest?: number | null; notes?: string };
type SessionInput = { title?: string; exercises: ExerciseInput[] };
type BaseWeekInput = Array<SessionInput & { weekday: Weekday }>;
type OverrideInput = { weekNumber: number; weekday: Weekday; session: SessionInput | null };
type RoutineInput = { baseWeek: BaseWeekInput; overrides: OverrideInput[] };
type MealInput = { name: string; dish?: string; items: Array<{ foodName: string; portion?: string }>; notes?: string };
type DietDaysInput = Array<{ weekday: Weekday; meals: MealInput[] }>;
type DietInput = { days: DietDaysInput; notes?: string };
type FoodOwner = { planId: string } | { templateId: string };

type PlanContentDeps = {
  exercises: Pick<ExerciseService, 'snapshotsByIds'>;
  foods: Pick<FoodService, 'saveIfMissing'>;
  logger: Pick<Logger, 'error'>;
};

const BAD_DATES_MESSAGE = 'Revisa las fechas del plan.';
const END_BEFORE_START_MESSAGE = 'La fecha de fin debe ser igual o posterior a la de inicio.';
const TOO_LONG_MESSAGE = 'El plan puede durar hasta 26 semanas.';
const EXERCISE_MISSING_MESSAGE = 'Algún ejercicio ya no existe.';
const DUPLICATE_SESSION_MESSAGE = 'Ese día ya tiene una sesión.';
const DUPLICATE_MENU_MESSAGE = 'Ese día ya tiene menú.';
const DUPLICATE_OVERRIDE_MESSAGE = 'Esa semana ya tiene una excepción para ese día.';

const weekdayIndex = (weekday: Weekday): number => WEEKDAYS.indexOf(weekday);

const assertNoRepeats = (keys: readonly string[], message: string): void => {
  if (new Set(keys).size !== keys.length) throw new AppError(message, 400);
};

const parsePlanDay = (input: string): Date => {
  const date = parseCalendarDay(input);
  if (!date) throw new AppError(BAD_DATES_MESSAGE, 400);
  return date;
};

const assertPlanRange = (start: Date, end: Date): void => {
  if (end.getTime() < start.getTime()) throw new AppError(END_BEFORE_START_MESSAGE, 400);
  if (totalDays(start, end) > PLAN_MAX_DAYS) throw new AppError(TOO_LONG_MESSAGE, 400);
};

// One entry per distinct food (accent- and case-insensitive); the first portion seen becomes the default one.
const collectFoods = (diet: DietContent): FoodInput[] => {
  const foods = new Map<string, FoodInput>();
  for (const item of diet.days.flatMap((day) => day.meals.flatMap((meal) => meal.items))) {
    const key = normalizeText(item.foodName);
    if (!foods.has(key)) foods.set(key, { name: item.foodName, defaultPortion: item.portion });
  }
  return [...foods.values()];
};

const createPlanContent = ({ exercises, foods, logger }: PlanContentDeps) => {
  // One query per collection for the whole routine; an id the library does not know is a 400.
  const snapshotsFor = async (inputs: readonly ExerciseInput[]): Promise<Map<string, ExerciseSnapshot>> => {
    const snapshots = await exercises.snapshotsByIds(inputs.map((input) => input.exerciseId.toLowerCase()));
    if (inputs.some((input) => !snapshots.has(input.exerciseId.toLowerCase()))) throw new AppError(EXERCISE_MISSING_MESSAGE, 400);
    return snapshots;
  };

  const sessionExercises = (session: SessionInput | null): ExerciseInput[] => session?.exercises ?? [];

  const toExercise = (input: ExerciseInput, snapshots: Map<string, ExerciseSnapshot>): RoutineExercise => {
    const exerciseId = input.exerciseId.toLowerCase();
    const snapshot = snapshots.get(exerciseId) as ExerciseSnapshot;
    return {
      exerciseId,
      nameSnapshot: snapshot.name,
      categoryNameSnapshot: snapshot.categoryName,
      equipmentNameSnapshot: snapshot.equipmentName,
      measure: snapshot.measure,
      // A set only keeps what its exercise measures: time, or reps and weight.
      series: input.series.map((set) =>
        snapshot.measure === 'time'
          ? { type: set.type, reps: '', load: '', durationSeconds: set.durationSeconds ?? null }
          : { type: set.type, reps: set.reps ?? '', load: set.load ?? '', durationSeconds: null },
      ),
      rest: input.rest ?? null,
      notes: input.notes ?? '',
    };
  };

  const toSession = (input: SessionInput, snapshots: Map<string, ExerciseSnapshot>): RoutineSession => ({
    title: input.title ?? '',
    exercises: input.exercises.map((exercise) => toExercise(exercise, snapshots)),
  });

  const toBaseWeek = (input: BaseWeekInput, snapshots: Map<string, ExerciseSnapshot>): RoutineDay[] => {
    assertNoRepeats(input.map((day) => day.weekday), DUPLICATE_SESSION_MESSAGE);
    return input
      .map((day) => ({ weekday: day.weekday, ...toSession(day, snapshots) }))
      .sort((a, b) => weekdayIndex(a.weekday) - weekdayIndex(b.weekday));
  };

  const toOverrides = (input: OverrideInput[], snapshots: Map<string, ExerciseSnapshot>): RoutineOverride[] => {
    assertNoRepeats(input.map((entry) => `${entry.weekNumber}:${entry.weekday}`), DUPLICATE_OVERRIDE_MESSAGE);
    return input
      .map((entry) => ({
        weekNumber: entry.weekNumber,
        weekday: entry.weekday,
        session: entry.session ? toSession(entry.session, snapshots) : null,
      }))
      .sort((a, b) => a.weekNumber - b.weekNumber || weekdayIndex(a.weekday) - weekdayIndex(b.weekday));
  };

  // Templates only have a base week.
  const buildBaseWeek = async (input: BaseWeekInput): Promise<RoutineDay[]> => {
    assertNoRepeats(input.map((day) => day.weekday), DUPLICATE_SESSION_MESSAGE);
    return toBaseWeek(input, await snapshotsFor(input.flatMap((day) => day.exercises)));
  };

  const buildRoutine = async ({ baseWeek, overrides }: RoutineInput): Promise<RoutineContent> => {
    assertNoRepeats(baseWeek.map((day) => day.weekday), DUPLICATE_SESSION_MESSAGE);
    const all = [...baseWeek.flatMap((day) => day.exercises), ...overrides.flatMap((entry) => sessionExercises(entry.session))];
    const snapshots = await snapshotsFor(all);
    return { baseWeek: toBaseWeek(baseWeek, snapshots), overrides: toOverrides(overrides, snapshots) };
  };

  // A loose list of exercises, for the owner's own routines: no days, no plan.
  const buildExercises = async (input: ExerciseInput[]): Promise<RoutineExercise[]> => {
    const snapshots = await snapshotsFor(input);
    return input.map((exercise) => toExercise(exercise, snapshots));
  };

  const buildDietDays = (input: DietDaysInput): DietDay[] => {
    assertNoRepeats(input.map((day) => day.weekday), DUPLICATE_MENU_MESSAGE);
    return input
      .map((day) => ({
        weekday: day.weekday,
        meals: day.meals.map((meal) => ({
          name: meal.name,
          ...(meal.dish ? { dish: meal.dish } : {}),
          items: meal.items.map((item) => ({ foodName: item.foodName, portion: item.portion ?? '' })),
          notes: meal.notes ?? '',
        })),
      }))
      .sort((a, b) => weekdayIndex(a.weekday) - weekdayIndex(b.weekday));
  };

  const buildDiet = (input: DietInput): DietContent => ({ days: buildDietDays(input.days), notes: input.notes ?? '' });

  // Runs after the write: if it fails the plan is already saved, so it only logs ids and a count (never a food name).
  const saveFoods = async (diet: DietContent, owner: FoodOwner): Promise<void> => {
    const results = await Promise.allSettled(collectFoods(diet).map((food) => foods.saveIfMissing(food)));
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) logger.error({ ...owner, failed }, 'Some foods of a diet could not be saved');
  };

  return { buildBaseWeek, buildExercises, buildRoutine, buildDietDays, buildDiet, saveFoods };
};

type PlanContentBuilder = ReturnType<typeof createPlanContent>;

export { assertPlanRange, collectFoods, createPlanContent, parsePlanDay };
export type { BaseWeekInput, DietDaysInput, DietInput, ExerciseInput, OverrideInput, PlanContentBuilder, RoutineInput };
