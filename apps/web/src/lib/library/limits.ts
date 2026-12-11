// Copy of the API limits (apps/api/src/config/library.ts), so she hears about them before sending.
const MB = 1024 * 1024;

const LIBRARY_TERM_NAME_MAX = 40;
const EXERCISE_NAME_MAX = 80;
const LIBRARY_SEARCH_MAX = 80;
const FOOD_NAME_MAX = 80;
// The API takes 60 for the whole portion; the rest is left for the measure.
const PORTION_AMOUNT_MAX = 40;

const IMAGE_MAX_BYTES: Readonly<Record<string, number>> = {
  'image/jpeg': 2 * MB,
  'image/png': 2 * MB,
  'image/webp': 2 * MB,
  'image/gif': 5 * MB,
};

export { EXERCISE_NAME_MAX, FOOD_NAME_MAX, IMAGE_MAX_BYTES, LIBRARY_SEARCH_MAX, LIBRARY_TERM_NAME_MAX, MB, PORTION_AMOUNT_MAX };
