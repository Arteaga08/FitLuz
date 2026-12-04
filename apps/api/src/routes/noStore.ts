import type { RequestHandler } from 'express';

// Responses carrying personal data or links must never be cached by the browser or a proxy.
const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

export { noStore };
