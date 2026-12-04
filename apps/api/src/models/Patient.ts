import { Schema, model } from 'mongoose';
import { E164_PATTERN, PATIENT_SEXES, PATIENT_STATUSES } from '../config/patients';
import { normalizeText } from '../utils/normalizeText';

const patientSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    // Lowercase, accent-free "first last": the search key. Maintained by the validate hook below.
    searchName: { type: String, required: true },
    phone: { type: String, required: true, match: E164_PATTERN },
    email: { type: String, lowercase: true, trim: true, maxlength: 254 },
    birthDate: { type: Date, required: true },
    sex: { type: String, enum: PATIENT_SEXES, required: true },
    heightCm: { type: Number, required: true, min: 50, max: 250 },
    goal: { type: String, default: '', trim: true, maxlength: 300 },
    status: { type: String, enum: PATIENT_STATUSES, default: 'active' },
    tagIds: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
    // Clinical fields: v1 payloads from fieldCipher (purpose 'clinical', AAD patient:<id>:<field>).
    // Never selected unless the service asks for them explicitly (detail view only).
    injuries: { type: String, select: false },
    allergies: { type: String, select: false },
    conditions: { type: String, select: false },
    notes: { type: String, select: false },
    // Last accepted notice. The status (pending / accepted / renewal_required) is derived on read.
    consent: {
      noticeVersion: { type: Number },
      acceptedAt: { type: Date },
    },
  },
  { timestamps: true },
);

patientSchema.index({ status: 1, lastName: 1 });
patientSchema.index({ tagIds: 1 });
patientSchema.index({ createdAt: -1 });

patientSchema.pre('validate', function () {
  if (typeof this.firstName === 'string' && typeof this.lastName === 'string') {
    this.searchName = normalizeText(`${this.firstName} ${this.lastName}`);
  }
});

const Patient = model('Patient', patientSchema);

export { Patient };
