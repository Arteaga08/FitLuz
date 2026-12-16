import type { RequestHandler } from 'express';
import { filterXSS } from 'xss';
import { assertDepth } from '../utils/assertDepth';
import { hasMarkup } from '../validators/plainText';

// Credentials must reach the service byte-for-byte, so they are never escaped.
const CREDENTIAL_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'token',
  'refreshToken',
  'code',
]);

// Free text stored as typed: escaping would turn "TA <120/80" into "TA &lt;120/80" and alter the hashed legal text.
// Their validators must use noMarkup (validators/plainText.ts), which rejects markup instead. Only strings are exempt.
const PLAIN_TEXT_KEYS = new Set(['injuries', 'allergies', 'conditions', 'notes', 'text', 'note', 'coachComment']);

const sanitizeValue = (value: unknown, depth = 1): unknown => {
  // The library also escapes a lone "<" or ">" ("RPE >8", "<70 kg"), so it only runs on what could open a tag.
  if (typeof value === 'string') return hasMarkup(value) ? filterXSS(value) : value;
  if (value !== null && typeof value === 'object') {
    assertDepth(depth);
    if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, depth + 1));
    const sanitized: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      const exempt = CREDENTIAL_KEYS.has(key) || (PLAIN_TEXT_KEYS.has(key) && typeof nested === 'string');
      sanitized[key] = exempt ? nested : sanitizeValue(nested, depth + 1);
    }
    return sanitized;
  }
  return value;
};

const sanitizeInput: RequestHandler = (req, _res, next) => {
  if (req.body !== undefined) req.body = sanitizeValue(req.body);
  next();
};

export { sanitizeInput };
