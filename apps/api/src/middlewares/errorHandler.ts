import type { ErrorRequestHandler } from 'express';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';

type ErrorHandlerDeps = {
  env: Pick<Env, 'nodeEnv'>;
  logger: Pick<Logger, 'error'>;
};

type KnownErrorShape = { name?: string; code?: number | string; type?: string };

// Normalizes known library errors into operational AppErrors with friendly Spanish messages.
const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  const shape = (error ?? {}) as KnownErrorShape;
  if (shape.type === 'entity.parse.failed') {
    return new AppError('No pudimos leer los datos enviados: el JSON no es válido.', 400);
  }
  if (shape.type === 'entity.too.large') {
    return new AppError('Los datos enviados son demasiado grandes.', 413);
  }
  if (shape.name === 'CastError') {
    return new AppError('Alguno de los valores enviados no es válido.', 400);
  }
  if (shape.name === 'ValidationError') {
    return new AppError('Algunos datos no son válidos. Revísalos e intenta de nuevo.', 400);
  }
  if (shape.code === 11000) {
    return new AppError('Ese registro ya existe.', 409);
  }
  if (shape.name === 'JsonWebTokenError' || shape.name === 'TokenExpiredError') {
    return new AppError('Tu sesión ya no es válida. Inicia sesión de nuevo.', 401);
  }
  if (shape.name === 'MulterError') {
    if (shape.code === 'LIMIT_FILE_SIZE') return new AppError('La imagen es demasiado pesada.', 413);
    return new AppError('No pudimos procesar el archivo. Revisa su tamaño y formato.', 400);
  }
  return new AppError('Algo salió mal. Intenta de nuevo.', 500, false);
};

// Consent links carry a live 64-hex token in the path: it must never reach the logs.
const TOKEN_IN_PATH = /[a-f0-9]{64}/gi;

const createErrorHandler =
  ({ env, logger }: ErrorHandlerDeps): ErrorRequestHandler =>
  (error, req, res, next) => {
    if (res.headersSent) return next(error);

    const appError = toAppError(error);
    if (!appError.isOperational) {
      // Only the error name is logged: messages can carry personal data.
      const name = error instanceof Error ? error.name : 'UnknownError';
      logger.error({ errorName: name, method: req.method, path: req.path.replace(TOKEN_IN_PATH, ':token') }, 'Unhandled error');
    }

    const body: { status: 'error'; message: string; code?: string; stack?: string } = {
      status: 'error',
      message: appError.message,
    };
    if (appError.code) body.code = appError.code;
    if (env.nodeEnv === 'development' && error instanceof Error && error.stack) {
      body.stack = error.stack;
    }
    return res.status(appError.statusCode).json(body);
  };

export { createErrorHandler };
