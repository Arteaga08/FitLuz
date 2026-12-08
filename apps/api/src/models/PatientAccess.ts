import { Schema, model } from 'mongoose';

// One document per invited patient. Inviting again overwrites it: one PIN and one phone at a time.
const patientAccessSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, unique: true },
    status: { type: String, enum: ['invited', 'active', 'locked', 'revoked', 'ended'], required: true },
    // Only with status 'ended'.
    endReason: { type: String, enum: ['expired', 'patient_inactive', 'consent'] },
    // sha256 of the invitation token; removed once it is used or revoked.
    invitationHash: { type: String },
    invitationExpiresAt: { type: Date },
    // When the invitation was issued: the anchor of the agenda rule and of the 60-day cap.
    issuedAt: { type: Date, required: true },
    // Privacy notice in force when invited. A newer one ends this access, accepted or not.
    noticeVersion: { type: Number, default: 0 },
    pinHash: { type: String },
    // sha256 of the token kept in the recognized phone.
    deviceHash: { type: String },
    failedPinAttempts: { type: Number, default: 0 },
    // Goes up with every invitation and revocation; tokens of an older generation are dead.
    generation: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

patientAccessSchema.index({ invitationHash: 1 }, { unique: true, sparse: true });
patientAccessSchema.index({ deviceHash: 1 }, { unique: true, sparse: true });

const PatientAccess = model('PatientAccess', patientAccessSchema);

export { PatientAccess };
