// Fixed by design (not environment variables): changing them is a security decision, not a deploy knob.
const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const CHALLENGE_TTL_SECONDS = 5 * 60;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_FAMILY_MAX_MS = 30 * 24 * 60 * 60 * 1000;

const BCRYPT_ROUNDS = 12;
const TOTP_EPOCH_TOLERANCE_SECONDS = 30;

// 5 failed attempts per 15 minutes per IP, shared by login, 2fa/verify and 2fa/enable.
const LOGIN_RATE_LIMIT = { windowMs: 15 * 60 * 1000, limit: 5 };

// Same account from many IPs. Anyone who knows the email can use it up and delay her login for the window.
const ACCOUNT_RATE_LIMIT = { windowMs: 60 * 60 * 1000, limit: 10 };

// Wrong codes of one account, whatever the IP. Counted in the database: a restart does not clear it.
const TWO_FACTOR_ACCOUNT_LIMIT = { windowMs: 60 * 60 * 1000, limit: 10 };

const ACCESS_COOKIE = 'access_token';
const REFRESH_COOKIE = 'refresh_token';
const CHALLENGE_COOKIE = 'challenge_token';
// Refresh and challenge cookies only travel to the auth router; access travels everywhere.
const AUTH_COOKIE_PATH = '/api/v1/auth';

export {
  ACCESS_COOKIE,
  ACCOUNT_RATE_LIMIT,
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_COOKIE_PATH,
  BCRYPT_ROUNDS,
  CHALLENGE_COOKIE,
  CHALLENGE_TTL_SECONDS,
  LOGIN_RATE_LIMIT,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_MS,
  SESSION_FAMILY_MAX_MS,
  TOTP_EPOCH_TOLERANCE_SECONDS,
  TWO_FACTOR_ACCOUNT_LIMIT,
};
