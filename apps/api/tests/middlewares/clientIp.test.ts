import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createClientIp } from '../../src/middlewares/clientIp';
import { createRateLimiter } from '../../src/middlewares/rateLimit';

const SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

const buildTestApp = (secret: string | null = SECRET, limit = 100) => {
  const app = express();
  app.set('trust proxy', false);
  app.use(createClientIp(secret));
  app.use(createRateLimiter({ windowMs: 60_000, limit, enabled: true }));
  app.get('/ip', (req, res) => {
    res.json({ ip: req.ip, headers: req.headers });
  });
  return app;
};

const fromWeb = (app: express.Express, ip: string, secret = SECRET) =>
  request(app).get('/ip').set('x-fitluz-client-ip', ip).set('x-fitluz-proxy-secret', secret);

const SOCKET_IP = /127\.0\.0\.1|::1/;

describe('client IP', () => {
  it('takes the visitor IP when the web proves who it is', async () => {
    expect((await fromWeb(buildTestApp(), '203.0.113.9')).body.ip).toBe('203.0.113.9');
    expect((await fromWeb(buildTestApp(), '2001:db8::7')).body.ip).toBe('2001:db8::7');
  });

  it.each([
    ['a wrong secret', '203.0.113.9', `${SECRET}x`],
    ['an empty secret', '203.0.113.9', ''],
    ['something that is not an IP', 'evil, 203.0.113.9', SECRET],
  ])('uses the connection IP with %s', async (_case, ip, secret) => {
    expect((await fromWeb(buildTestApp(), ip, secret)).body.ip).toMatch(SOCKET_IP);
  });

  it('uses the connection IP without a configured secret', async () => {
    expect((await fromWeb(buildTestApp(null), '203.0.113.9')).body.ip).toMatch(SOCKET_IP);
  });

  it('never reads X-Forwarded-For', async () => {
    const res = await request(buildTestApp()).get('/ip').set('X-Forwarded-For', '203.0.113.9');
    expect(res.body.ip).toMatch(SOCKET_IP);
  });

  it('removes its two headers so they never reach a log', async () => {
    for (const secret of [SECRET, 'wrong']) {
      const { headers } = (await fromWeb(buildTestApp(), '203.0.113.9', secret)).body;
      expect(headers).not.toHaveProperty('x-fitluz-proxy-secret');
      expect(headers).not.toHaveProperty('x-fitluz-client-ip');
    }
  });

  it('counts limits by the visitor IP, and X-Forwarded-For does not open a new count', async () => {
    const app = buildTestApp(SECRET, 1);
    await fromWeb(app, '203.0.113.1').expect(200);
    await fromWeb(app, '203.0.113.1').expect(429);
    await fromWeb(app, '203.0.113.2').expect(200);
    await request(app).get('/ip').set('X-Forwarded-For', '198.51.100.1').expect(200);
    await request(app).get('/ip').set('X-Forwarded-For', '198.51.100.2').expect(429);
  });
});
