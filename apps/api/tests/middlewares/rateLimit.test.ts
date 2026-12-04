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

describe('createRateLimiter with skipSuccessfulRequests', () => {
  const buildFailureApp = () => {
    const app = express();
    app.use(createRateLimiter({ windowMs: 60_000, limit: 2, enabled: true, skipSuccessfulRequests: true }));
    app.get('/attempt', (req, res) => {
      res.status(req.query.ok === '1' ? 200 : 401).json({ ok: req.query.ok === '1' });
    });
    return app;
  };

  it('does not count successful responses against the limit', async () => {
    const app = buildFailureApp();
    for (let i = 0; i < 6; i += 1) {
      await request(app).get('/attempt?ok=1').expect(200);
    }
  });

  it('blocks once the failed attempts reach the limit, even for a correct attempt afterwards', async () => {
    const app = buildFailureApp();
    await request(app).get('/attempt').expect(401);
    await request(app).get('/attempt').expect(401);
    const blocked = await request(app).get('/attempt');
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/Demasiados intentos/);
    await request(app).get('/attempt?ok=1').expect(429);
  });
});
