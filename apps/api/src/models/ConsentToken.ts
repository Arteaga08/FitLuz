import { Schema, model } from 'mongoose';

const consentTokenSchema = new Schema({
  // One document per patient: issuing a new link replaces the previous one (a single valid link by construction).
  patientId: { type: Schema.Types.ObjectId, required: true, unique: true },
  // Only the SHA-256 of the token is stored; the raw token exists only inside the link.
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

// MongoDB removes expired documents on its own (about once a minute); queries still check expiresAt.
consentTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const ConsentToken = model('ConsentToken', consentTokenSchema);

export { ConsentToken };
