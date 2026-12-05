import { Schema, model } from 'mongoose';
import { DIET_NOTES_MAX, TEMPLATE_NAME_MAX } from '../config/plans';
import { normalizeText } from '../utils/normalizeText';
import { dietDaySchema } from './planShapes';

// Deleting a template never touches a plan: assigning one copies its content into the plan.
const dietTemplateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: TEMPLATE_NAME_MAX },
    nameKey: { type: String, required: true, unique: true },
    days: { type: [dietDaySchema], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: DIET_NOTES_MAX },
  },
  { timestamps: true },
);

dietTemplateSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const DietTemplate = model('DietTemplate', dietTemplateSchema);

export { DietTemplate };
