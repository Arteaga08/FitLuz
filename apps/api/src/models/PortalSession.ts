import { Schema, model } from 'mongoose';

// Refresh tokens of the patients, apart from the owner's: a token of one side is unknown to the other.
const portalSessionSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    generation: { type: Number, required: true },
    // sha256 of the opaque token. The raw token only ever lives in the browser cookie.
    tokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByHash: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

portalSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PortalSession = model('PortalSession', portalSessionSchema);

export { PortalSession };
