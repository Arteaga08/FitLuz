import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { MetricDefinition } from '../../src/models/MetricDefinition';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('metric_definition_routes_test');

const env = createTestEnv();
const BASE = '/api/v1/metric-definitions';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const signIn = async () => accessCookie(env, await createTestUser());

describe('authentication and caching', () => {
  it.each([
    ['get', ''],
    ['post', ''],
    ['patch', '/64b7f0c2a1b2c3d4e5f60718'],
  ] as const)('%s %s requires a session', async (method, path) => {
    const res = await request(app)[method](`${BASE}${path}`).send({});
    expect(res.status).toBe(401);
  });

  it('sends no-store on every answer', async () => {
    const cookie = await signIn();
    const list = await request(app).get(BASE).set('Cookie', cookie);
    const created = await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Pliegue', unit: 'mm' });
    const invalid = await request(app).post(BASE).set('Cookie', cookie).send({});
    for (const res of [list, created, invalid]) expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('GET /metric-definitions', () => {
  it('returns the built-in catalog and the active custom metrics; archived only on request', async () => {
    const cookie = await signIn();
    const a = await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Pliegue', unit: 'mm' });
    await request(app).patch(`${BASE}/${a.body.data.id}`).set('Cookie', cookie).send({ active: false });
    await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Otra', unit: 'u' });
    const res = await request(app).get(BASE).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.builtin.map((metric: { key: string }) => metric.key)).toContain('weightKg');
    expect(res.body.data.custom.map((metric: { label: string }) => metric.label)).toEqual(['Otra']);
    const all = await request(app).get(`${BASE}?includeArchived=true`).set('Cookie', cookie);
    expect(all.body.data.custom).toHaveLength(2);
  });
});

describe('POST and PATCH /metric-definitions', () => {
  it('creates with 201 and rejects a repeated label with 409', async () => {
    const cookie = await signIn();
    const res = await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Pliegue', unit: 'mm' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ message: 'Métrica creada.', data: { label: 'Pliegue', unit: 'mm', active: true } });
    const dup = await request(app).post(BASE).set('Cookie', cookie).send({ label: 'PLIÉGUE', unit: 'mm' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Ya tienes una métrica con ese nombre.');
  });

  it('answers 400 in plain language for a missing label', async () => {
    const res = await request(app).post(BASE).set('Cookie', await signIn()).send({ unit: 'mm' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Escribe el nombre de la métrica.');
  });

  it('edits label and active but never the unit', async () => {
    const cookie = await signIn();
    const created = await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Pliegue', unit: 'mm' });
    const res = await request(app)
      .patch(`${BASE}/${created.body.data.id}`)
      .set('Cookie', cookie)
      .send({ label: 'Pliegue 2', unit: 'cm' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ message: 'Métrica guardada.', data: { label: 'Pliegue 2', unit: 'mm' } });
  });

  it('answers 404 for a malformed or missing id', async () => {
    const cookie = await signIn();
    expect((await request(app).patch(`${BASE}/nope`).set('Cookie', cookie).send({ active: false })).status).toBe(404);
    expect((await request(app).patch(`${BASE}/64b7f0c2a1b2c3d4e5f60718`).set('Cookie', cookie).send({ active: false })).status).toBe(404);
  });

  it('keeps the label out of the audit log', async () => {
    const cookie = await signIn();
    await request(app).post(BASE).set('Cookie', cookie).send({ label: 'Etiqueta confidencial', unit: 'mm' });
    expect(await MetricDefinition.countDocuments()).toBe(1);
    expect(JSON.stringify(await AuditLog.find({ module: 'tracking' }).lean())).not.toContain('confidencial');
  });
});
