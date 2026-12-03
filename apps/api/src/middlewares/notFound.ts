import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError('No encontramos lo que buscas.', 404));
};

export { notFound };
