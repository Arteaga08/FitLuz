import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createErrorHandler } from '../../src/middlewares/errorHandler';
import { objectIdParam } from '../../src/middlewares/objectIdParam';

const buildTestApp = () => {
  const app = express();
  app.get('/items/:id', objectIdParam('id'), (req, res) => {
    res.json({ id: req.params.id });
  });
  app.use(createErrorHandler({ env: { nodeEnv: 'test' }, logger: { error: () => undefined } }));
  return app;
};

describe('objectIdParam', () => {
  it('lets a valid ObjectId through', async () => {
    const res = await request(buildTestApp()).get('/items/64b7f0c2a1b2c3d4e5f60718');
    expect(res.status).toBe(200);
  });

  it('answers 404 (not 400) for a malformed id', async () => {
    const res = await request(buildTestApp()).get('/items/abc');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'No encontramos ese registro.' });
  });
});
