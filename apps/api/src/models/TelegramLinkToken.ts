import { Schema, model } from 'mongoose';

// Single-use token of the t.me deep link. Only its hash is stored; one at a time.
const telegramLinkTokenSchema = new Schema({
  key: { type: String, default: 'main', immutable: true, unique: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

telegramLinkTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const TelegramLinkToken = model('TelegramLinkToken', telegramLinkTokenSchema);

export { TelegramLinkToken };
