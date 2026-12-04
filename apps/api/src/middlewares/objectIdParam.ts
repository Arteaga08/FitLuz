import type { RequestHandler } from 'express';
import { Types } from 'mongoose';
import { AppError } from '../utils/AppError';

// A malformed id is the same as a missing one: 404, never 400 (nothing to learn about ids).
const objectIdParam =
  (name: string): RequestHandler =>
  (req, _res, next) => {
    const value = req.params[name];
    if (typeof value !== 'string' || !Types.ObjectId.isValid(value)) {
      return next(new AppError('No encontramos ese registro.', 404));
    }
    return next();
  };

export { objectIdParam };
