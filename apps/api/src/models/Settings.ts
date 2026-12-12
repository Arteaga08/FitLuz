import { Schema, model } from 'mongoose';
import { DEFAULT_THEME, THEMES } from '../config/theme';
import { HEX_COLOR_PATTERN } from '../config/patients';
import { DEFAULT_DIGEST_HOUR, DEFAULT_LEAD_MINUTES, DIGEST_HOUR_RANGE, LEAD_MINUTES_RANGE } from '../config/reminders';

const settingsSchema = new Schema(
  {
    // Fixed key + unique index = a single settings document per deployment.
    key: { type: String, default: 'main', immutable: true, unique: true },
    practitionerName: { type: String, default: '', trim: true, maxlength: 120 },
    clinicName: { type: String, default: '', trim: true, maxlength: 120 },
    primaryColor: { type: String, default: null, match: HEX_COLOR_PATTERN },
    theme: { type: String, enum: THEMES, default: DEFAULT_THEME },
    defaultFeeCents: {
      type: Number,
      default: 0,
      min: 0,
      max: 100_000_000,
      validate: { validator: Number.isInteger, message: 'defaultFeeCents must be an integer' },
    },
    waMessageTemplate: { type: String, default: '', trim: true, maxlength: 500 },
    dailyDigestHour: {
      type: Number,
      default: DEFAULT_DIGEST_HOUR,
      ...DIGEST_HOUR_RANGE,
      validate: { validator: Number.isInteger, message: 'dailyDigestHour must be an integer' },
    },
    appointmentLeadMinutes: {
      type: Number,
      default: DEFAULT_LEAD_MINUTES,
      ...LEAD_MINUTES_RANGE,
      validate: { validator: Number.isInteger, message: 'appointmentLeadMinutes must be an integer' },
    },
    // Public url of the logo. Written only by the logo upload endpoints, never by PATCH /settings.
    logo: { type: String, default: null },
    // Storage id of the logo, needed to replace or delete it. Never leaves the server.
    logoPublicId: { type: String, default: null, select: false },
  },
  { timestamps: true },
);

const Settings = model('Settings', settingsSchema);

export { Settings };
