import { Schema, model } from 'mongoose';
import { TEMPLATE_NAME_MAX } from '../config/plans';
import { normalizeText } from '../utils/normalizeText';
import { routineDaySchema } from './planShapes';

// Deleting a template never touches a plan: assigning one copies its content into the plan.
const routineTemplateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: TEMPLATE_NAME_MAX },
    nameKey: { type: String, required: true, unique: true },
    baseWeek: { type: [routineDaySchema], default: [] },
  },
  { timestamps: true },
);

routineTemplateSchema.pre('validate', function () {
  if (typeof this.name === 'string') this.nameKey = normalizeText(this.name);
});

const RoutineTemplate = model('RoutineTemplate', routineTemplateSchema);

export { RoutineTemplate };
