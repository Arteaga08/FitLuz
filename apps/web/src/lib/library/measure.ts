import type { ExerciseMeasure } from '@app/shared';

// The category only suggests the default of a new exercise; each exercise keeps its own measure.
const TIME_CATEGORIES: ReadonlySet<string> = new Set(['cardio', 'movilidad']);

const normalize = (name: string) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

const suggestMeasure = (categoryName: string | undefined): ExerciseMeasure =>
  categoryName && TIME_CATEGORIES.has(normalize(categoryName)) ? 'time' : 'reps_weight';

export { suggestMeasure };
