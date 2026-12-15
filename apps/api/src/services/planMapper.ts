import type { DietDay, DietTemplateDto, PlanContent, PlanDetail, PlanStatus, PlanSummary, RoutineDay, ExerciseMeasure, RoutineExercise, RoutineTemplateDto, SetType, Weekday } from '@app/shared';
import { APP_TIMEZONE } from '../config/tracking';
import { formatCalendarDay, todayInZone } from '../utils/calendarDay';
import { weekCount } from '../utils/planWeeks';

type IdLike = { toString: () => string };

// Structural types shared by hydrated and lean documents. Sub-documents are read field by field on purpose:
// the exercise id is an ObjectId in the database and a string in the API.
type RawExercise = {
  exerciseId: IdLike;
  nameSnapshot: string;
  categoryNameSnapshot: string;
  equipmentNameSnapshot: string;
  measure?: string | null | undefined;
  series: ReadonlyArray<{ type: string; reps: string; load: string; durationSeconds?: number | null | undefined }>;
  rest?: number | null | undefined;
  notes: string;
};
type RawRoutineDay = { weekday: string; title: string; exercises: readonly RawExercise[] };
type RawMeal = { name: string; dish?: string | null | undefined; notes: string; items: ReadonlyArray<{ foodName: string; portion: string }> };
type RawDietDay = { weekday: string; meals: readonly RawMeal[] };

type PlanLike = {
  _id: IdLike;
  patientId: IdLike;
  title: string;
  startDate: Date;
  endDate: Date;
  status: string;
  copiedFromPlanId?: IdLike | null | undefined;
  templateRefs?: { routineTemplateId?: IdLike | null | undefined; dietTemplateId?: IdLike | null | undefined } | null | undefined;
  createdAt: Date;
};

const toRoutineExercises = (exercises: readonly RawExercise[]): RoutineExercise[] =>
  exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId.toString(),
    nameSnapshot: exercise.nameSnapshot,
    categoryNameSnapshot: exercise.categoryNameSnapshot,
    equipmentNameSnapshot: exercise.equipmentNameSnapshot,
    // Plans saved before F7x have no measure or duration: reps and weight.
    measure: (exercise.measure ?? 'reps_weight') as ExerciseMeasure,
    series: exercise.series.map((set) => ({ type: set.type as SetType, reps: set.reps, load: set.load, durationSeconds: set.durationSeconds ?? null })),
    rest: exercise.rest ?? null,
    notes: exercise.notes,
  }));

const toRoutineDays = (days: readonly RawRoutineDay[]): RoutineDay[] =>
  days.map((day) => ({ weekday: day.weekday as Weekday, title: day.title, exercises: toRoutineExercises(day.exercises) }));

const toDietDays = (days: readonly RawDietDay[]): DietDay[] =>
  days.map((day) => ({
    weekday: day.weekday as Weekday,
    meals: day.meals.map((meal) => ({
      name: meal.name,
      ...(meal.dish ? { dish: meal.dish } : {}),
      items: meal.items.map((item) => ({ foodName: item.foodName, portion: item.portion })),
      notes: meal.notes,
    })),
  }));

const toRoutineTemplateDto = (doc: { id: string; name: string; baseWeek: readonly RawRoutineDay[] }): RoutineTemplateDto => ({
  id: doc.id,
  name: doc.name,
  baseWeek: toRoutineDays(doc.baseWeek),
});

const toDietTemplateDto = (doc: { id: string; name: string; days: readonly RawDietDay[]; notes: string }): DietTemplateDto => ({
  id: doc.id,
  name: doc.name,
  days: toDietDays(doc.days),
  notes: doc.notes,
});

// Without decrypting anything: the history and Home only need these fields.
const toPlanSummary = (doc: PlanLike, now: Date): PlanSummary => ({
  id: doc._id.toString(),
  patientId: doc.patientId.toString(),
  title: doc.title,
  startDate: formatCalendarDay(doc.startDate),
  endDate: formatCalendarDay(doc.endDate),
  status: doc.status as PlanStatus,
  weekCount: weekCount(doc.startDate, doc.endDate),
  // Calendar days compare as YYYY-MM-DD strings.
  isExpired: doc.status === 'active' && formatCalendarDay(doc.endDate) < todayInZone(now, APP_TIMEZONE),
  copiedFromPlanId: doc.copiedFromPlanId?.toString() ?? null,
  createdAt: doc.createdAt.toISOString(),
});

const toPlanDetail = (doc: PlanLike, content: PlanContent, now: Date): PlanDetail => ({
  ...toPlanSummary(doc, now),
  ...content,
  templateRefs: {
    routineTemplateId: doc.templateRefs?.routineTemplateId?.toString() ?? null,
    dietTemplateId: doc.templateRefs?.dietTemplateId?.toString() ?? null,
  },
});

export { toDietDays, toDietTemplateDto, toPlanDetail, toPlanSummary, toRoutineDays, toRoutineExercises, toRoutineTemplateDto };
export type { PlanLike, RawExercise };
