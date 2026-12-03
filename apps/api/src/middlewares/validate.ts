import type { Request, RequestHandler } from 'express';
import type { ObjectSchema } from 'joi';
import { AppError } from '../utils/AppError';

type ValidationSource = 'body' | 'query' | 'params';

// req.query is a getter in Express 5, so validated values are pinned as an own property.
const assignValidated = (req: Request, source: ValidationSource, value: unknown): void => {
  if (source === 'body') {
    req.body = value;
    return;
  }
  Object.defineProperty(req, source, { value, configurable: true, enumerable: true, writable: true });
};

const validate =
  (schema: ObjectSchema, source: ValidationSource = 'body'): RequestHandler =>
  (req, _res, next) => {
    const { value, error } = schema.validate(req[source] ?? {}, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400));
    }
    assignValidated(req, source, value);
    return next();
  };

export { validate };
export type { ValidationSource };
