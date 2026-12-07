import { Schema, model } from 'mongoose';
import { DIGEST_RUN_TTL_SECONDS } from '../config/reminders';

// Creating it is how a tick claims the digest of a day: the unique index lets only one win.
const digestRunSchema = new Schema({
  day: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  createdAt: { type: Date, default: Date.now, expires: DIGEST_RUN_TTL_SECONDS },
});

const DigestRun = model('DigestRun', digestRunSchema);

export { DigestRun };
