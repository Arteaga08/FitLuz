import { Schema, model } from 'mongoose';
import { FOOD_NAME_MAX, FOOD_PORTION_MAX } from '../config/library';
import { normalizeText } from '../utils/normalizeText';

// Saved foods for autocomplete. Plans store the food name as text, so deleting one never breaks a plan.
const foodSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: FOOD_NAME_MAX },
    nameKey: { type: String, required: true, unique: true },
    defaultPortion: { type: String, default: '', trim: true, maxlength: FOOD_PORTION_MAX },
  },
  { timestamps: true },
);

foodSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const Food = model('Food', foodSchema);

export { Food };
