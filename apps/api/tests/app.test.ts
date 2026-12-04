import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { createLogger } from '../src/config/logger';
import { createTestEnv } from './helpers/testEnv';

const env = createTestEnv();
const logger = createLogger(env);

const buildTestApp = (options: { dbReady?: boolean; withRoutes?: boolean; rateLimit?: boolean } = {}) => {
  const { dbReady = true, withRoutes = false, rateLimit = false } = options;
  const apiRouter = Router();
  if (withRoutes) {
    apiRouter.post('/echo', (req, res) => {
      res.json({ body: req.body, query: req.query });
    });
  }
  return buildApp({
    env: rateLimit ? createTestEnv({ RATE_LIMIT_ENABLED: 'true' }) : env,
    logger,
    isDbReady: () => dbReady,
    apiRouter,
  });
};

describe('health', () => {
  it('answers liveness without touching the database', async () => {
    const res = await request(buildTestApp({ dbReady: false })).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
  });

  it('answers readiness 200 when the database is connected and 503 otherwise', async () => {
    const ready = await request(buildTestApp({ dbReady: true })).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    const notReady = await request(buildTestApp({ dbReady: false })).get('/api/v1/health/ready');
    expect(notReady.status).toBe(503);
    expect(notReady.body.status).toBe('error');
  });
});

describe('security chain', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const res = await request(buildTestApp()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('answers unknown routes with the standard 404 envelope', async () => {
    const res = await request(buildTestApp()).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ status: 'error', message: 'No encontramos lo que buscas.' });
  });

  it('rejects mutating requests from an origin outside the whitelist', async () => {
    const res = await request(buildTestApp({ withRoutes: true }))
      .post('/api/v1/echo')
      .set('Origin', 'https://evil.example.com')
      .send({});
    expect(res.status).toBe(403);
  });

  it('allows credentialed CORS only for whitelisted origins', async () => {
    const allowed = await request(buildTestApp()).get('/api/v1/health').set('Origin', 'http://localhost:3000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    const denied = await request(buildTestApp()).get('/api/v1/health').set('Origin', 'https://evil.example.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers 400 (not 500) for malformed JSON and 413 for oversized bodies', async () => {
    const app = buildTestApp({ withRoutes: true });
    const malformed = await request(app).post('/api/v1/echo').set('Content-Type', 'application/json').send('{"a":');
    expect(malformed.status).toBe(400);
    const big = await request(app).post('/api/v1/echo').send({ text: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
  });

  it('sanitizes NoSQL operators, XSS and query strings end to end', async () => {
    const res = await request(buildTestApp({ withRoutes: true }))
      .post('/api/v1/echo?$where=1&ok=yes')
      .send({ email: { $gt: '' }, name: 'Ana<script>x</script>' });
    expect(res.status).toBe(200);
    expect(res.body.body.email).toEqual({});
    expect(res.body.body.name).not.toContain('<script>');
    expect(res.body.query).toEqual({ ok: 'yes' });
  });

  it('rejects a foreign origin before reading the body', async () => {
    const res = await request(buildTestApp({ withRoutes: true }))
      .post('/api/v1/echo')
      .set('Origin', 'https://evil.example')
      .send({ pad: 'x'.repeat(11_000) });
    expect(res.status).toBe(403);
  });

  it('applies the global rate limit but never to health checks', async () => {
    const app = buildTestApp({ withRoutes: true, rateLimit: true });
    for (let i = 0; i < 650; i += 1) {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
    }
    let limited = 0;
    for (let i = 0; i < 650 && limited === 0; i += 1) {
      const res = await request(app).post('/api/v1/echo').send({});
      if (res.status === 429) limited += 1;
    }
    expect(limited).toBe(1);
  });
});
