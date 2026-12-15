import type { SetType, Weekday } from '@app/shared';

// Fixed by design (not environment variables): these are product decisions, not deploy knobs.
// Monday first: it is the order of a week in es-MX.
const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const PLAN_TITLE_MAX = 80;
const TEMPLATE_NAME_MAX = 80;
const PLAN_MAX_DAYS = 182;
const PLAN_MAX_WEEKS = Math.ceil(PLAN_MAX_DAYS / 7);

const SESSION_TITLE_MAX = 60;
const MAX_EXERCISES_PER_SESSION = 30;
const SET_TYPES: readonly SetType[] = ['warmup', 'working', 'failure', 'drop'];
const SETS_MAX = 20;
const REPS_MAX = 20;
const LOAD_MAX = 30;
// Target time of one set of a `time` exercise: up to two hours.
const DURATION_SECONDS_MAX = 7200;
const REST_SECONDS_MAX = 600;
const EXERCISE_NOTES_MAX = 300;

const MEAL_NAME_MAX = 40;
const MEAL_DISH_MAX = 80;
const MAX_MEALS_PER_DAY = 10;
const MAX_ITEMS_PER_MEAL = 20;
const FOOD_PORTION_MAX = 60;
const FOOD_NAME_MAX = 80;
const MEAL_NOTES_MAX = 300;
const DIET_NOTES_MAX = 1000;

// A whole plan is far bigger than the global 10 kb body limit.
const PLAN_BODY_LIMIT = '128kb';

export {
  DIET_NOTES_MAX,
  DURATION_SECONDS_MAX,
  EXERCISE_NOTES_MAX,
  FOOD_NAME_MAX,
  FOOD_PORTION_MAX,
  LOAD_MAX,
  MAX_EXERCISES_PER_SESSION,
  MAX_ITEMS_PER_MEAL,
  MAX_MEALS_PER_DAY,
  MEAL_DISH_MAX,
  MEAL_NAME_MAX,
  MEAL_NOTES_MAX,
  PLAN_BODY_LIMIT,
  PLAN_MAX_DAYS,
  PLAN_MAX_WEEKS,
  PLAN_TITLE_MAX,
  REPS_MAX,
  REST_SECONDS_MAX,
  SESSION_TITLE_MAX,
  SETS_MAX,
  SET_TYPES,
  TEMPLATE_NAME_MAX,
  WEEKDAYS,
};
