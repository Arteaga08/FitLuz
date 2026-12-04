import { Schema, model } from 'mongoose';

// Only patientId and date are plain (ordering, ranges, one record per day). Every value, the height copy
// and the notes live in `data`, one encrypted blob (see measurementCodec).
const measurementSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    // Calendar day stored as midnight UTC.
    date: { type: Date, required: true },
    data: { type: String, required: true, match: /^v1:/ },
  },
  { timestamps: true },
);

// Serves the list, ranges, comparison and the purge by patient.
measurementSchema.index({ patientId: 1, date: 1 }, { unique: true });

const Measurement = model('Measurement', measurementSchema);

export { Measurement };
