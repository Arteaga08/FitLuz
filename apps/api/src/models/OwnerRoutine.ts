import { Schema, model } from 'mongoose';
import { OWNER_ROUTINE_NAME_MAX } from '../config/ownerNotebook';
import { WEEKDAYS } from '../config/plans';
import { exerciseSchema } from './planShapes';

// One routine of the owner's own notebook. Plain text, like the routine templates: it holds no patient and no result.
// What she did in a session lives, encrypted, in OwnerWorkoutLog. Several routines can fall on the same weekday.
const ownerRoutineSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: OWNER_ROUTINE_NAME_MAX },
    weekdays: { type: [{ type: String, enum: WEEKDAYS }], default: [] },
    exercises: { type: [exerciseSchema], default: [] },
  },
  { timestamps: true },
);

ownerRoutineSchema.index({ userId: 1, createdAt: 1 });

const OwnerRoutine = model('OwnerRoutine', ownerRoutineSchema);

export { OwnerRoutine };
