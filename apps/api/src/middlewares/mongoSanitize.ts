import type { Request, RequestHandler } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isForbiddenKey = (key: string): boolean =>
  key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key);

// Recursive, in place; covers nested objects and arrays.
const sanitizeInPlace = (value: unknown): void => {
  if (Array.isArray(value)) {
    value.forEach(sanitizeInPlace);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (isForbiddenKey(key)) {
      delete record[key];
      continue;
    }
    sanitizeInPlace(record[key]);
  }
};

// In Express 5 req.query is a getter recomputed on every access, so the sanitized
// object is redefined as an own property to make the cleanup stick.
const pinQuery = (req: Request): void => {
  const query = req.query;
  sanitizeInPlace(query);
  Object.defineProperty(req, 'query', { value: query, configurable: true, enumerable: true, writable: true });
};

const mongoSanitize: RequestHandler = (req, _res, next) => {
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.params);
  pinQuery(req);
  next();
};

export { mongoSanitize, sanitizeInPlace };
