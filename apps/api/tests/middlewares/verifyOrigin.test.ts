import type { ErrorRequestHandler } from 'express';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createVerifyOrigin } from '../../src/middlewares/verifyOrigin';

const miniErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  res.status(err.statusCode ?? 500).json({ message: err.message });
};

const buildTestApp = () => {
  const app = express();
  app.use(createVerifyOrigin(['https://app.example.com']));
  app.all('/resource', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(miniErrorHandler);
  return app;
};

describe('verifyOrigin', () => {
  it('rejects mutating requests from an origin outside the whitelist', async () => {
    const res = await request(buildTestApp()).post('/resource').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
  });

  it('allows mutating requests from a whitelisted origin', async () => {
    const res = await request(buildTestApp()).post('/resource').set('Origin', 'https://app.example.com');
    expect(res.status).toBe(200);
  });

  it('falls back to the Referer when there is no Origin', async () => {
    const allowed = await request(buildTestApp()).delete('/resource').set('Referer', 'https://app.example.com/page');
    expect(allowed.status).toBe(200);
    const denied = await request(buildTestApp()).delete('/resource').set('Referer', 'https://evil.example.com/page');
    expect(denied.status).toBe(403);
    const garbage = await request(buildTestApp()).delete('/resource').set('Referer', 'not a url');
    expect(garbage.status).toBe(403);
  });

  it('allows requests with neither Origin nor Referer (server to server)', async () => {
    const res = await request(buildTestApp()).post('/resource');
    expect(res.status).toBe(200);
  });

  it('ignores safe methods', async () => {
    const res = await request(buildTestApp()).get('/resource').set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(200);
  });
});
