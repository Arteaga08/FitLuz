import { Schema, model } from 'mongoose';

// The practitioner's chat: one per deployment (fixed key + unique index).
const telegramLinkSchema = new Schema({
  key: { type: String, default: 'main', immutable: true, unique: true },
  chatId: { type: String, required: true, select: false },
  linkedAt: { type: Date, required: true },
});

const TelegramLink = model('TelegramLink', telegramLinkSchema);

export { TelegramLink };
