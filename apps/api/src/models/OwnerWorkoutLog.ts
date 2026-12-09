import { Schema, model } from 'mongoose';

// One session of the owner's own notebook: one per routine and day, so two routines done the same day are two logs.
// What she did lives encrypted in `data`. A deleted routine keeps its logs, so routineId may point to nothing.
const ownerWorkoutLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    routineId: { type: Schema.Types.ObjectId, ref: 'OwnerRoutine', required: true },
    // Calendar day stored as midnight UTC.
    date: { type: Date, required: true },
    // A save over an older version is refused.
    version: { type: Number, required: true },
    // Library ids of the exercises of the routine with at least one set done, no numbers: it finds "the last time she did
    // this exercise" without opening every log.
    exerciseIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Exercise' }], default: [] },
    data: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

ownerWorkoutLogSchema.index({ userId: 1, routineId: 1, date: 1 }, { unique: true });
ownerWorkoutLogSchema.index({ userId: 1, date: -1, createdAt: -1 });
ownerWorkoutLogSchema.index({ userId: 1, exerciseIds: 1, date: -1, createdAt: -1 });

const OwnerWorkoutLog = model('OwnerWorkoutLog', ownerWorkoutLogSchema);

export { OwnerWorkoutLog };
