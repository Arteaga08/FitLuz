import { Schema } from 'mongoose';
import { EXERCISE_MEASURES } from '../config/library';
import {
  DURATION_SECONDS_MAX,
  EXERCISE_NOTES_MAX,
  FOOD_NAME_MAX,
  FOOD_PORTION_MAX,
  LOAD_MAX,
  MEAL_DISH_MAX,
  MEAL_NAME_MAX,
  MEAL_NOTES_MAX,
  REPS_MAX,
  REST_SECONDS_MAX,
  SESSION_TITLE_MAX,
  SET_TYPES,
  WEEKDAYS,
} from '../config/plans';

// Sub-schemas for the template content (templates are stored in plain text: they belong to no patient).
// A plan keeps the same shapes, but inside its encrypted blob.
const text = (max: number) => ({ type: String, default: '', trim: true, maxlength: max });

const setSchema = new Schema(
  {
    type: { type: String, enum: SET_TYPES, required: true },
    reps: text(REPS_MAX),
    load: text(LOAD_MAX),
    durationSeconds: { type: Number, default: null, min: 0, max: DURATION_SECONDS_MAX },
  },
  { _id: false },
);

const exerciseSchema = new Schema(
  {
    exerciseId: { type: Schema.Types.ObjectId, ref: 'Exercise', required: true },
    nameSnapshot: { type: String, required: true },
    categoryNameSnapshot: { type: String, required: true },
    equipmentNameSnapshot: { type: String, required: true },
    measure: { type: String, enum: EXERCISE_MEASURES, default: 'reps_weight' },
    series: { type: [setSchema], default: [] },
    rest: { type: Number, default: null, min: 0, max: REST_SECONDS_MAX },
    notes: text(EXERCISE_NOTES_MAX),
  },
  { _id: false },
);

const routineDaySchema = new Schema(
  {
    weekday: { type: String, enum: WEEKDAYS, required: true },
    title: { type: String, default: '', trim: true, maxlength: SESSION_TITLE_MAX },
    exercises: { type: [exerciseSchema], default: [] },
  },
  { _id: false },
);

const dietItemSchema = new Schema(
  { foodName: { type: String, required: true, trim: true, maxlength: FOOD_NAME_MAX }, portion: text(FOOD_PORTION_MAX) },
  { _id: false },
);

const dietMealSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: MEAL_NAME_MAX },
    dish: text(MEAL_DISH_MAX),
    items: { type: [dietItemSchema], default: [] },
    notes: text(MEAL_NOTES_MAX),
  },
  { _id: false },
);

const dietDaySchema = new Schema(
  { weekday: { type: String, enum: WEEKDAYS, required: true }, meals: { type: [dietMealSchema], default: [] } },
  { _id: false },
);

export { dietDaySchema, exerciseSchema, routineDaySchema };
