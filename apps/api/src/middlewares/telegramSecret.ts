import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const SECRET_HEADER = 'x-telegram-bot-api-secret-token';

const hasTelegramSecret = (req: Request, secret: string): boolean => {
  const expected = Buffer.from(secret);
  const given = Buffer.from(req.get(SECRET_HEADER) ?? '');
  const sameLength = given.length === expected.length;
  // On a length mismatch compare against itself, so the time taken says nothing about the secret.
  const equal = timingSafeEqual(sameLength ? given : expected, expected);
  return sameLength && equal;
};

// Telegram authenticates its webhook with the secret_token we registered, sent back in a header.
const createTelegramSecret =
  (secret: string | null): RequestHandler =>
  (req, _res, next) => {
    if (!secret) return next(new AppError('No encontramos lo que buscas.', 404));
    if (!hasTelegramSecret(req, secret)) return next(new AppError('No autorizado.', 401));
    return next();
  };

export { createTelegramSecret, hasTelegramSecret };
