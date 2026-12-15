// Calendar days of the app time zone, today included.
const WORKOUT_EDITABLE_DAYS = 7;
const WORKOUT_PATIENT_VISIBLE_DAYS = 30;
const WORKOUT_OWNER_DEFAULT_DAYS = 30;
const WORKOUT_OWNER_MAX_DAYS = 92;

const WORKOUT_MAX_EXERCISES = 30;
const WORKOUT_MAX_SETS = 20;
const WORKOUT_MAX_REPS = 1000;
const WORKOUT_MAX_WEIGHT_KG = 1000;
// Same limit as the target time of a plan set.
const WORKOUT_MAX_DURATION_SECONDS = 7200;
// Reps in reserve (shown as "RER"): how many reps were left in the tank.
const WORKOUT_MAX_RIR = 5;
const WORKOUT_NOTE_MAX = 500;
const WORKOUT_COMMENT_MAX = 1000;
const WORKOUT_MAX_COMMENTS = 100;

// Random id of each logged entry and set, so her comments stay where she wrote them.
const WORKOUT_ENTRY_ID_BYTES = 8;
const WORKOUT_ENTRY_ID_PATTERN = /^[a-f0-9]{16}$/;

// Room for the longest log the validators accept (630 notes of 500 accented characters).
const WORKOUT_BODY_LIMIT = '768kb';

export {
  WORKOUT_BODY_LIMIT,
  WORKOUT_COMMENT_MAX,
  WORKOUT_EDITABLE_DAYS,
  WORKOUT_ENTRY_ID_BYTES,
  WORKOUT_ENTRY_ID_PATTERN,
  WORKOUT_MAX_COMMENTS,
  WORKOUT_MAX_DURATION_SECONDS,
  WORKOUT_MAX_EXERCISES,
  WORKOUT_MAX_REPS,
  WORKOUT_MAX_RIR,
  WORKOUT_MAX_SETS,
  WORKOUT_MAX_WEIGHT_KG,
  WORKOUT_NOTE_MAX,
  WORKOUT_OWNER_DEFAULT_DAYS,
  WORKOUT_OWNER_MAX_DAYS,
  WORKOUT_PATIENT_VISIBLE_DAYS,
};
