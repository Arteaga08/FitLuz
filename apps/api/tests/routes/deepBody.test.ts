import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { createTestEnv } from '../helpers/testEnv';

const env = createTestEnv();
const apiRouter = Router();
apiRouter.post('/echo', (_req, res) => {
  res.json({ ok: true });
});
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true, apiRouter });

// `levels` containers inside one another, the root object included.
const nestedObject = (levels: number): string => `${'{"a":'.repeat(levels)}1${'}'.repeat(levels)}`;
const nestedArray = (levels: number): string => `{"a":${'['.repeat(levels - 1)}${']'.repeat(levels - 1)}}`;

const post = (body: string) =>
  request(app).post('/api/v1/echo').set('Content-Type', 'application/json').send(body);

describe('deeply nested bodies', () => {
  it('accepts 32 levels', async () => {
    expect((await post(nestedObject(32))).status).toBe(200);
    expect((await post(nestedArray(32))).status).toBe(200);
  });

  it('answers 400 from 33 levels on', async () => {
    expect((await post(nestedObject(33))).status).toBe(400);
    expect((await post(nestedArray(33))).status).toBe(400);
  });

  it('answers 400, not 500, to a body deep enough to exhaust the stack', async () => {
    const res = await post(nestedArray(4000));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('La petición no tiene un formato válido.');
  });
});
