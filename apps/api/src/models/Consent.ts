import { Schema, model } from 'mongoose';
import { USER_AGENT_MAX_LENGTH } from '../config/patients';
import { makeAppendOnly } from '../utils/appendOnly';

const consentSchema = new Schema({
  patientId: { type: Schema.Types.ObjectId, required: true, index: true },
  noticeVersion: { type: Number, required: true },
  noticeHash: { type: String, required: true },
  acceptedAt: { type: Date, required: true },
  ip: { type: String, maxlength: 64 },
  userAgent: { type: String, maxlength: USER_AGENT_MAX_LENGTH },
});

// Evidence of consent: never edited and never deleted by the app (it survives a patient deletion on purpose).
makeAppendOnly(consentSchema, 'Consent');

const Consent = model('Consent', consentSchema);

export { Consent };
