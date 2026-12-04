// Fixed by design (not environment variables): these are product and security decisions, not deploy knobs.
const CLINICAL_FIELD_LIMITS = { injuries: 800, allergies: 800, conditions: 800, notes: 2000 } as const;

const PATIENT_SEXES = ['female', 'male', 'other'] as const;
const PATIENT_STATUSES = ['active', 'inactive'] as const;
const MAX_TAGS_PER_PATIENT = 20;

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
// Neutral on purpose: the app carries no brand colors in code.
const DEFAULT_TAG_COLOR = '#6B7280';

const CONSENT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// generateToken() returns 64 hex characters; anything else is rejected before touching the database.
const CONSENT_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const USER_AGENT_MAX_LENGTH = 512;

// 20 requests per 15 minutes per IP, shared by every public route.
const PUBLIC_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 20 };

const PRIVACY_NOTICE_MIN_LENGTH = 50;
const PRIVACY_NOTICE_MAX_LENGTH = 50_000;
const PRIVACY_NOTICE_BODY_LIMIT = '64kb';

export {
  CLINICAL_FIELD_LIMITS,
  CONSENT_TOKEN_PATTERN,
  CONSENT_TOKEN_TTL_MS,
  DEFAULT_TAG_COLOR,
  E164_PATTERN,
  HEX_COLOR_PATTERN,
  MAX_TAGS_PER_PATIENT,
  PATIENT_SEXES,
  PATIENT_STATUSES,
  PRIVACY_NOTICE_BODY_LIMIT,
  PRIVACY_NOTICE_MAX_LENGTH,
  PRIVACY_NOTICE_MIN_LENGTH,
  PUBLIC_RATE_LIMIT,
  USER_AGENT_MAX_LENGTH,
};
