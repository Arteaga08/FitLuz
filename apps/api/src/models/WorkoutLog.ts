import { Schema, model } from 'mongoose';

// One document per patient, day and session (a patient can do more than one session the same day). What the patient did and what she answered live encrypted in `data`.
const workoutLogSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    planId: { type: Schema.Types.ObjectId, ref: 'Plan', required: true },
    // Calendar days stored as midnight UTC. sessionDay is the plan day whose routine was done.
    date: { type: Date, required: true },
    sessionDay: { type: Date, required: true },
    // Both sides write the same document: a save over an older version is refused.
    version: { type: Number, required: true },
    data: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

workoutLogSchema.index({ patientId: 1, date: 1, sessionDay: 1 }, { unique: true });

const WorkoutLog = model('WorkoutLog', workoutLogSchema);

export { WorkoutLog };
