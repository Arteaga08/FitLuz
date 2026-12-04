import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// A malformed id is the same as a missing one: 404, never 400 (nothing to learn about ids).
// Valid ids are lowercased so every layer (queries, audit, encryption AAD) sees the canonical form.
const objectIdParam =
  (name: string): RequestHandler =>
  (req, _res, next) => {
    const value = req.params[name];
    if (typeof value !== 'string' || !OBJECT_ID_PATTERN.test(value)) {
      return next(new AppError('No encontramos ese registro.', 404));
    }
    req.params[name] = value.toLowerCase();
    return next();
  };

export { objectIdParam };
