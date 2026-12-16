import { Schema, model } from 'mongoose';

const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // sha256 of the opaque token. The raw token only ever lives in the browser cookie.
    tokenHash: { type: String, required: true, unique: true },
    // All tokens descended from one login share a family, so a reuse can revoke the whole lineage.
    familyId: { type: String, required: true, index: true },
    // The account's sessionVersion at login, kept through every rotation: a reset makes the whole family useless.
    sessionVersion: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
    // Hard cap: the family cannot be renewed past login + 30 days, however often it is used.
    familyExpiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByHash: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// MongoDB removes expired documents without a cron.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshToken = model('RefreshToken', refreshTokenSchema);

export { RefreshToken };
