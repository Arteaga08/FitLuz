import type { RequestHandler } from 'express';
import { filterXSS } from 'xss';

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

const sanitizeValue = (value: unknown): unknown => {
  if (typeof value === 'string') return filterXSS(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value !== null && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      sanitized[key] = CREDENTIAL_KEYS.has(key) ? nested : sanitizeValue(nested);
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
