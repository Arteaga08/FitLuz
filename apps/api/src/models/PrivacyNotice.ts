import { Schema, model } from 'mongoose';
import { PRIVACY_NOTICE_MAX_LENGTH } from '../config/patients';
import { makeAppendOnly } from '../utils/appendOnly';

const privacyNoticeSchema = new Schema({
  version: { type: Number, required: true, unique: true, min: 1 },
  text: { type: String, required: true, maxlength: PRIVACY_NOTICE_MAX_LENGTH },
  // SHA-256 of the exact published text: proof of what each patient accepted.
  hash: { type: String, required: true },
  publishedAt: { type: Date, required: true },
});

// Published versions are immutable: a correction is a new version.
makeAppendOnly(privacyNoticeSchema, 'PrivacyNotice');

const PrivacyNotice = model('PrivacyNotice', privacyNoticeSchema);

export { PrivacyNotice };
