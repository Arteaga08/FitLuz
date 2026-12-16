import { Schema, model } from 'mongoose';
import { hashPassword } from '../utils/passwordHash';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: true, select: false },
    twoFactor: {
      // v1 payload from fieldCipher (purpose 'totp', AAD user:<id>:twoFactor.secret). Never selected unless a service asks for it explicitly.
      secret: { type: String, select: false },
      enabled: { type: Boolean, default: false },
      enabledAt: { type: Date },
      // Last accepted TOTP time step: a code can be used once (anti-replay).
      lastTimeStep: { type: Number, select: false },
      // Codes tried since failedCodesSince; a correct one clears both. See twoFactorAttempts.
      failedCodes: { type: Number, select: false },
      failedCodesSince: { type: Date, select: false },
    },
    // Embedded in every JWT as `sv`. Bumping it kills access tokens and challenges immediately.
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await hashPassword(this.password);
});

const User = model('User', userSchema);

export { User };
