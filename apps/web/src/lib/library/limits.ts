// Copy of the API limits (apps/api/src/config/library.ts), so she hears about them before sending.
const MB = 1024 * 1024;

const LIBRARY_TERM_NAME_MAX = 40;
const EXERCISE_NAME_MAX = 80;
const LIBRARY_SEARCH_MAX = 80;
const FOOD_NAME_MAX = 80;
// The API takes 60 for the whole portion; the rest is left for the measure.
const PORTION_AMOUNT_MAX = 40;

// Plans (apps/api/src/config/plans.ts).
const PLAN_TITLE_MAX = 80;
const TEMPLATE_NAME_MAX = 80;
const PLAN_MAX_DAYS = 182;
const SESSION_TITLE_MAX = 60;
const MAX_EXERCISES_PER_SESSION = 30;
const SETS_MAX = 20;
const REPS_MAX = 20;
const LOAD_MAX = 30;
const EXERCISE_NOTES_MAX = 300;
const REST_SECONDS_MAX = 600;
const MAX_MEALS_PER_DAY = 10;
const MAX_ITEMS_PER_MEAL = 20;
const MEAL_NAME_MAX = 40;
const MEAL_DISH_MAX = 80;
const FOOD_PORTION_MAX = 60;
const MEAL_NOTES_MAX = 300;
const DIET_NOTES_MAX = 1000;

const IMAGE_MAX_BYTES: Readonly<Record<string, number>> = {
  'image/jpeg': 2 * MB,
  'image/png': 2 * MB,
  'image/webp': 2 * MB,
  'image/gif': 5 * MB,
};

export {
  DIET_NOTES_MAX,
  EXERCISE_NAME_MAX,
  EXERCISE_NOTES_MAX,
  FOOD_NAME_MAX,
  FOOD_PORTION_MAX,
  IMAGE_MAX_BYTES,
  LIBRARY_SEARCH_MAX,
  LIBRARY_TERM_NAME_MAX,
  LOAD_MAX,
  MAX_EXERCISES_PER_SESSION,
  MAX_ITEMS_PER_MEAL,
  MAX_MEALS_PER_DAY,
  MB,
  MEAL_DISH_MAX,
  MEAL_NAME_MAX,
  MEAL_NOTES_MAX,
  PLAN_MAX_DAYS,
  PLAN_TITLE_MAX,
  PORTION_AMOUNT_MAX,
  REPS_MAX,
  REST_SECONDS_MAX,
  SESSION_TITLE_MAX,
  SETS_MAX,
  TEMPLATE_NAME_MAX,
};
