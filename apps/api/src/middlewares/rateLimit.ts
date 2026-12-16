import type { Request, RequestHandler } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';

type RateLimiterOptions = {
  windowMs: number;
  limit: number;
  enabled: boolean;
  message?: string;
  // Count only failed responses (status >= 400). Used by login so a correct password never uses up attempts.
  skipSuccessfulRequests?: boolean;
  // What is counted. By default the client IP.
  keyGenerator?: (req: Request) => string;
  // Requests that do not count at all.
  skip?: (req: Request) => boolean;
};

const DEFAULT_MESSAGE = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';

// One limiter per sensitive action, each with its own MemoryStore (single instance only).
const createRateLimiter = ({
  windowMs,
  limit,
  enabled,
  message = DEFAULT_MESSAGE,
  skipSuccessfulRequests = false,
  keyGenerator,
  skip,
}: RateLimiterOptions): RequestHandler => {
  if (!enabled) return (_req, _res, next) => next();
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: new MemoryStore(),
    skipSuccessfulRequests,
    // Both headers are ignored on purpose (see clientIp.ts); without this the library warns that they are.
    validate: { xForwardedForHeader: false, forwardedHeader: false },
    message: { status: 'error', message },
    ...(keyGenerator ? { keyGenerator } : {}),
    ...(skip ? { skip } : {}),
  });
};

export { createRateLimiter };
