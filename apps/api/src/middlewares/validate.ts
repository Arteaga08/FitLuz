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

// Joi checks every item of a list, and keeps every error, before it looks at the maximum length. With a list the
// first error ends the work; a flat form still gets all its messages at once.
const holdsList = (schema: ObjectSchema): boolean => JSON.stringify(schema.describe()).includes('"type":"array"');

const validate = (schema: ObjectSchema, source: ValidationSource = 'body'): RequestHandler => {
  const abortEarly = holdsList(schema);
  return (req, _res, next) => {
    const { value, error } = schema.validate(req[source] ?? {}, { abortEarly, stripUnknown: true, convert: true });
    if (error) {
      return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400));
    }
    assignValidated(req, source, value);
    return next();
  };
};

export { validate };
export type { ValidationSource };
