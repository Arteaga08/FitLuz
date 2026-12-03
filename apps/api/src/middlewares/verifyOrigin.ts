import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const originFromReferer = (referer: string | undefined): string | undefined => {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return referer; // unparseable: it will not match the whitelist
  }
};

// CSRF defense in depth. Requests with neither Origin nor Referer are not browser CSRF
// (server to server, health checks); authentication still applies to them.
const createVerifyOrigin =
  (allowedOrigins: readonly string[]): RequestHandler =>
  (req, _res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();
    const origin = req.get('origin') ?? originFromReferer(req.get('referer'));
    if (origin === undefined || allowedOrigins.includes(origin)) return next();
    return next(new AppError('No pudimos verificar el origen de la solicitud.', 403));
  };

export { createVerifyOrigin };
