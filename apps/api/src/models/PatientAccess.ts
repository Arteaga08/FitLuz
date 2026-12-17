import { Schema, model } from 'mongoose';

// A browser that entered with the link and the PIN: from then on the PIN alone is enough there.
const deviceSchema = new Schema(
  {
    // sha256 of the token kept in that browser.
    hash: { type: String, required: true },
    createdAt: { type: Date, required: true },
    // The least recently used one leaves when the list is full.
    lastUsedAt: { type: Date, required: true },
  },
  { _id: false },
);

// One document per invited patient. Inviting again overwrites it: one link and one PIN at a time.
const patientAccessSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, unique: true },
    status: { type: String, enum: ['invited', 'active', 'locked', 'revoked', 'ended'], required: true },
    // Only with status 'ended'.
    endReason: { type: String, enum: ['expired', 'patient_inactive', 'consent'] },
    // sha256 of the personal link token. It lives as long as the access: it identifies, the PIN proves.
    invitationHash: { type: String },
    // Only while the PIN has not been created.
    invitationExpiresAt: { type: Date },
    // When the invitation was issued: the anchor of the agenda rule and of the 60-day cap.
    issuedAt: { type: Date, required: true },
    // Privacy notice in force when invited. A newer one ends this access, accepted or not.
    noticeVersion: { type: Number, default: 0 },
    pinHash: { type: String },
    // Absent rather than empty when there is none, so it stays out of the unique index.
    devices: { type: [deviceSchema], default: undefined },
    failedPinAttempts: { type: Number, default: 0 },
    // Goes up with every invitation and revocation; tokens of an older generation are dead.
    generation: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

patientAccessSchema.index({ invitationHash: 1 }, { unique: true, sparse: true });
patientAccessSchema.index({ 'devices.hash': 1 }, { unique: true, partialFilterExpression: { 'devices.hash': { $exists: true } } });

const PatientAccess = model('PatientAccess', patientAccessSchema);

export { PatientAccess };
