// Fixed by design (not environment variables): these are product and security decisions, not deploy knobs.
const MB = 1024 * 1024;

const LIBRARY_TERM_NAME_MAX = 40;
const EXERCISE_NAME_MAX = 80;
const EXERCISE_MEASURES = ['reps_weight', 'time'] as const;
const FOOD_NAME_MAX = 80;
const FOOD_PORTION_MAX = 60;
const LIBRARY_SEARCH_MAX = 80;

// What the server accepts after reading the real bytes of the file (never just the declared MIME or extension).
const IMAGE_TYPES = ['jpeg', 'png', 'webp', 'gif'] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

const MIME_BY_TYPE: Readonly<Record<ImageType, string>> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

// Exercises may carry an animated GIF; the logo goes into PDFs, so it stays a still image (and never SVG).
const EXERCISE_IMAGE_TYPES: readonly ImageType[] = ['jpeg', 'png', 'webp', 'gif'];
const LOGO_IMAGE_TYPES: readonly ImageType[] = ['jpeg', 'png', 'webp'];

const IMAGE_MAX_BYTES: Readonly<Record<ImageType, number>> = {
  jpeg: 2 * MB,
  png: 2 * MB,
  webp: 2 * MB,
  gif: 5 * MB,
};
// Hard ceiling handed to multer; the per-type limit is applied once the real type is known.
const UPLOAD_HARD_LIMIT_BYTES = 5 * MB;

// 20 uploads per 15 minutes per IP, shared by the exercise and logo upload routes.
const UPLOAD_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 20 };

const FOOD_AUTOCOMPLETE_MAX = 10;
const FOOD_LIST_MAX = 50;

const STORAGE_FOLDERS = ['exercises', 'branding'] as const;

export {
  EXERCISE_IMAGE_TYPES,
  EXERCISE_MEASURES,
  EXERCISE_NAME_MAX,
  FOOD_AUTOCOMPLETE_MAX,
  FOOD_LIST_MAX,
  FOOD_NAME_MAX,
  FOOD_PORTION_MAX,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  LIBRARY_SEARCH_MAX,
  LIBRARY_TERM_NAME_MAX,
  LOGO_IMAGE_TYPES,
  MIME_BY_TYPE,
  STORAGE_FOLDERS,
  UPLOAD_HARD_LIMIT_BYTES,
  UPLOAD_RATE_LIMIT,
};
export type { ImageType };
