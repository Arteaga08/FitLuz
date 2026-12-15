import { Schema, model } from 'mongoose';
import { isVideoKey } from '../integrations/videoStorage/videoStoragePort';
import { WORKOUT_ENTRY_ID_PATTERN } from '../config/workoutLog';
import { WORKOUT_VIDEO_CONTENT_TYPES, WORKOUT_VIDEO_MAX_BYTES, WORKOUT_VIDEO_STATUSES } from '../config/workoutVideo';

// One video per logged exercise. Nothing clinical in clear: the object key is a random uuid, and the file itself lives in
// the private bucket. `expired` keeps the document so the exercise can say "ya no está disponible"; it goes with the patient.
const workoutVideoSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    logId: { type: Schema.Types.ObjectId, ref: 'WorkoutLog', required: true },
    // The fixed id of the exercise inside the log, the same one her comments hang from.
    entryId: { type: String, required: true, match: WORKOUT_ENTRY_ID_PATTERN },
    key: { type: String, required: true, validate: { validator: isVideoKey, message: 'key must be an opaque video key' } },
    status: { type: String, enum: WORKOUT_VIDEO_STATUSES, default: 'pending', required: true },
    contentType: { type: String, enum: WORKOUT_VIDEO_CONTENT_TYPES, required: true },
    sizeBytes: { type: Number, required: true, min: 1, max: WORKOUT_VIDEO_MAX_BYTES, validate: Number.isInteger },
    // Set when the upload is confirmed: expiresAt is readyAt plus 14 days.
    readyAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true },
);

workoutVideoSchema.index({ logId: 1, entryId: 1, status: 1 });
workoutVideoSchema.index({ status: 1, expiresAt: 1 });
workoutVideoSchema.index({ patientId: 1 });

const WorkoutVideo = model('WorkoutVideo', workoutVideoSchema);

export { WorkoutVideo };
