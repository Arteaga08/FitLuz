import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { RequestHandler } from 'express';
import { CLIENT_IP_HEADER, PROXY_SECRET_HEADER } from '../config/proxy';

// Hashing first gives timingSafeEqual two buffers of the same length.
const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

// req.ip is what limits, the audit log and the consent evidence use. It is the connection IP unless the web proves
// itself with the shared secret. X-Forwarded-For is never read: any client can write it.
const createClientIp = (secret: string | null): RequestHandler => {
  const expected = secret ? digest(secret) : null;
  return (req, _res, next) => {
    const sentSecret = req.headers[PROXY_SECRET_HEADER];
    const sentIp = req.headers[CLIENT_IP_HEADER];
    delete req.headers[PROXY_SECRET_HEADER];
    delete req.headers[CLIENT_IP_HEADER];

    const trusted = expected !== null && typeof sentSecret === 'string' && timingSafeEqual(digest(sentSecret), expected);
    if (trusted && typeof sentIp === 'string' && isIP(sentIp)) {
      Object.defineProperty(req, 'ip', { value: sentIp, configurable: true, enumerable: true });
    }
    next();
  };
};

export { createClientIp };
