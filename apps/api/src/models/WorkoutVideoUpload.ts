import { Schema, model } from 'mongoose';

// One per upload asked for. It is what the daily limit counts, so deleting or failing a video does not give one back.
const workoutVideoUploadSchema = new Schema({
  patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
  createdAt: { type: Date, required: true },
});

workoutVideoUploadSchema.index({ patientId: 1, createdAt: 1 });
// Gone after a day, when it no longer counts.
workoutVideoUploadSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

const WorkoutVideoUpload = model('WorkoutVideoUpload', workoutVideoUploadSchema);

export { WorkoutVideoUpload };
