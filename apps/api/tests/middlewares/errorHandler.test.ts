import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createErrorHandler } from '../../src/middlewares/errorHandler';
import { AppError } from '../../src/utils/AppError';

const buildTestApp = (nodeEnv: 'development' | 'production', error: unknown) => {
  const logger = { error: vi.fn() };
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.post('/fail', (_req, _res, next) => next(error));
  app.use(createErrorHandler({ env: { nodeEnv }, logger }));
  return { app, logger };
};

describe('errorHandler', () => {
  it('returns operational errors with their own status and message', async () => {
    const { app, logger } = buildTestApp('production', new AppError('No encontramos eso.', 404));
    const res = await request(app).post('/fail');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'No encontramos eso.' });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('hides internals of unexpected errors in production and never leaks the stack', async () => {
    const { app, logger } = buildTestApp('production', new Error('db password is hunter2'));
    const res = await request(app).post('/fail');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ status: 'error', message: 'Algo salió mal. Intenta de nuevo.' });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('hunter2');
  });

  it('includes the stack only in development', async () => {
    const { app } = buildTestApp('development', new Error('boom'));
    const res = await request(app).post('/fail');
    expect(res.body.stack).toContain('boom');
  });

  it('maps malformed JSON to 400 and oversized bodies to 413', async () => {
    const { app } = buildTestApp('production', new Error('unused'));
    const malformed = await request(app).post('/fail').set('Content-Type', 'application/json').send('{"a":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toMatch(/JSON/);
    const big = await request(app).post('/fail').send({ text: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
  });

  it.each([
    ['CastError', 400],
    ['ValidationError', 400],
    ['JsonWebTokenError', 401],
    ['TokenExpiredError', 401],
    ['MulterError', 400],
  ])('maps %s to status %i', async (name, status) => {
    const error = Object.assign(new Error('internal detail'), { name });
    const { app } = buildTestApp('production', error);
    const res = await request(app).post('/fail');
    expect(res.status).toBe(status);
    expect(res.body.message).not.toContain('internal detail');
  });

  it.each([
    ['LIMIT_FILE_SIZE', 413, 'La imagen es demasiado pesada.'],
    ['LIMIT_FILE_COUNT', 400, 'No pudimos procesar el archivo. Revisa su tamaño y formato.'],
    ['LIMIT_FIELD_COUNT', 400, 'No pudimos procesar el archivo. Revisa su tamaño y formato.'],
    ['LIMIT_UNEXPECTED_FILE', 400, 'No pudimos procesar el archivo. Revisa su tamaño y formato.'],
  ])('maps a MulterError with code %s to %i', async (code, status, message) => {
    const error = Object.assign(new Error('multer internal detail'), { name: 'MulterError', code });
    const { app } = buildTestApp('production', error);
    const res = await request(app).post('/fail');
    expect(res.status).toBe(status);
    expect(res.body.message).toBe(message);
  });

  it('maps a duplicate key error to 409 without echoing the duplicated value', async () => {
    const error = Object.assign(new Error('E11000 duplicate key { phone: "+5255" }'), { code: 11000 });
    const { app } = buildTestApp('production', error);
    const res = await request(app).post('/fail');
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).not.toContain('+5255');
  });

  it('never writes a consent token to the log', async () => {
    const token = 'ab'.repeat(32);
    const logger = { error: vi.fn() };
    const app = express();
    app.post('/public/consent/:token', (_req, _res, next) => next(new Error('boom')));
    app.use(createErrorHandler({ env: { nodeEnv: 'production' }, logger }));
    await request(app).post(`/public/consent/${token}`);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(token);
    expect(JSON.stringify(logger.error.mock.calls)).toContain('/public/consent/:token');
  });
});
