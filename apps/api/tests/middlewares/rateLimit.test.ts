import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../../src/middlewares/rateLimit';

const buildTestApp = (enabled: boolean) => {
  const app = express();
  app.use(createRateLimiter({ windowMs: 60_000, limit: 2, enabled }));
  app.get('/ping', (_req, res) => {
    res.json({ ok: true });
  });
  return app;
};

describe('createRateLimiter', () => {
  it('blocks requests over the limit with a friendly message', async () => {
    const app = buildTestApp(true);
    await request(app).get('/ping').expect(200);
    await request(app).get('/ping').expect(200);
    const res = await request(app).get('/ping');
    expect(res.status).toBe(429);
    expect(res.body.status).toBe('error');
    expect(res.body.message).toMatch(/Demasiados intentos/);
  });

  it('is a no-op when disabled', async () => {
    const app = buildTestApp(false);
    for (let i = 0; i < 5; i += 1) {
      await request(app).get('/ping').expect(200);
    }
  });

  it('uses an independent store per limiter', async () => {
    const first = buildTestApp(true);
    const second = buildTestApp(true);
    await request(first).get('/ping').expect(200);
    await request(first).get('/ping').expect(200);
    await request(first).get('/ping').expect(429);
    await request(second).get('/ping').expect(200);
  });
});
