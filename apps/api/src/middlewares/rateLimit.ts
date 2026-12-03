import type { RequestHandler } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';

type RateLimiterOptions = {
  windowMs: number;
  limit: number;
  enabled: boolean;
  message?: string;
};

const DEFAULT_MESSAGE = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';

// One limiter per sensitive action, each with its own MemoryStore (single instance only).
const createRateLimiter = ({ windowMs, limit, enabled, message = DEFAULT_MESSAGE }: RateLimiterOptions): RequestHandler => {
  if (!enabled) return (_req, _res, next) => next();
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: new MemoryStore(),
    message: { status: 'error', message },
  });
};

export { createRateLimiter };
