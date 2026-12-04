import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('measurement_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const signIn = async () => accessCookie(env, await createTestUser());

const setup = async () => {
  const cookie = await signIn();
  const patient = await Patient.create(buildPatientInput({ heightCm: 170 }));
  const url = `${BASE}/patients/${patient.id}/measurements`;
  const post = (body: Record<string, unknown>, target = url) => request(app).post(target).set('Cookie', cookie).send(body);
  const get = (path: string) => request(app).get(`${url}${path}`).set('Cookie', cookie);
  return { cookie, patient, url, post, get };
};

describe('authentication and caching', () => {
  it.each([
    ['get', `/patients/${MISSING}/measurements`],
    ['post', `/patients/${MISSING}/measurements`],
    ['get', `/patients/${MISSING}/measurements/series`],
    ['get', `/patients/${MISSING}/measurements/compare`],
    ['get', `/patients/${MISSING}/measurements/export.csv`],
    ['get', `/patients/${MISSING}/measurements/${MISSING}`],
    ['patch', `/patients/${MISSING}/measurements/${MISSING}`],
    ['delete', `/patients/${MISSING}/measurements/${MISSING}`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { post, get } = await setup();
    const created = await post({ date: '2026-11-20', weightKg: 70 });
    for (const res of [created, await get(''), await get('/series?metric=weightKg'), await post({})]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('POST /patients/:id/measurements', () => {
  it('creates with 201, computes the bmi and ignores the one in the body', async () => {
    const { post } = await setup();
    const res = await post({ date: '2026-11-20', weightKg: 70, bmi: 99, waistCm: 80, notes: 'Buen día' });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Registro guardado.');
    expect(res.body.data).toMatchObject({ weightKg: 70, bmi: 24.2, heightCmSnapshot: 170, waistCm: 80, date: '2026-11-20' });
  });

  it('answers 409 for a second record on the same day', async () => {
    const { post } = await setup();
    await post({ date: '2026-11-20', weightKg: 70 });
    const res = await post({ date: '2026-11-20', weightKg: 71 });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Ya hay un registro de ese día; edítalo.');
  });

  it('answers 400 in plain language and 404 for malformed, missing patients', async () => {
    const { post, cookie } = await setup();
    const bad = await post({ date: '2026-11-20', weightKg: 5 });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('Revisa el peso (kg).');
    expect((await post({ date: '2026-11-20', weightKg: 70 }, `${BASE}/patients/nope/measurements`)).status).toBe(404);
    expect((await post({ date: '2026-11-20', weightKg: 70 }, `${BASE}/patients/${MISSING}/measurements`)).status).toBe(404);
    expect(await Measurement.countDocuments()).toBe(0);
    expect(cookie).toBeTruthy();
  });
});

describe('list, detail, edit and delete', () => {
  it('lists newest first with pagination meta', async () => {
    const { post, get } = await setup();
    await post({ date: '2026-11-01', weightKg: 72 });
    await post({ date: '2026-11-20', weightKg: 70 });
    const res = await get('?limit=1');
    expect(res.status).toBe(200);
    expect(res.body.data.map((item: { date: string }) => item.date)).toEqual(['2026-11-20']);
    expect(res.body.meta).toMatchObject({ total: 2, pages: 2 });
    expect((await get('?from=2026-11-10')).body.data).toHaveLength(1);
  });

  it('reads one record, edits it with null clearing a field, and deletes it', async () => {
    const { post, cookie, url } = await setup();
    const { id } = (await post({ date: '2026-11-20', weightKg: 70, waistCm: 80 })).body.data;
    expect((await request(app).get(`${url}/${id}`).set('Cookie', cookie)).body.data).toMatchObject({ id, waistCm: 80 });
    const edited = await request(app).patch(`${url}/${id}`).set('Cookie', cookie).send({ weightKg: 68, waistCm: null });
    expect(edited.status).toBe(200);
    expect(edited.body.data.waistCm).toBeUndefined();
    expect(edited.body.data).toMatchObject({ weightKg: 68, bmi: 23.5 });
    const removed = await request(app).delete(`${url}/${id}`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.message).toBe('Registro eliminado.');
    expect((await request(app).get(`${url}/${id}`).set('Cookie', cookie)).status).toBe(404);
  });

  it('answers 404 for malformed ids and for another patient\'s record', async () => {
    const { post, cookie, url } = await setup();
    const { id } = (await post({ date: '2026-11-20', weightKg: 70 })).body.data;
    const other = await Patient.create(buildPatientInput());
    const otherUrl = `${BASE}/patients/${other.id}/measurements`;
    for (const target of [`${url}/nope`, `${url}/${MISSING}`, `${otherUrl}/${id}`]) {
      expect((await request(app).get(target).set('Cookie', cookie)).status).toBe(404);
      expect((await request(app).patch(target).set('Cookie', cookie).send({ weightKg: 60 })).status).toBe(404);
      expect((await request(app).delete(target).set('Cookie', cookie)).status).toBe(404);
    }
    expect(await Measurement.countDocuments()).toBe(1);
  });
});

describe('series and compare', () => {
  it('returns the series for a metric and rejects unknown ones', async () => {
    const { post, get } = await setup();
    await post({ date: '2026-11-01', weightKg: 72, waistCm: 85 });
    await post({ date: '2026-11-10', weightKg: 71 });
    await post({ date: '2026-11-20', weightKg: 70, waistCm: 82 });
    const res = await get('/series?metric=waistCm');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      metric: { key: 'waistCm', label: 'Cintura', unit: 'cm' },
      points: [
        { date: '2026-11-01', value: 85 },
        { date: '2026-11-20', value: 82 },
      ],
    });
    expect((await get('/series?metric=shoeSize')).status).toBe(400);
    expect((await get('/series')).status).toBe(400);
    expect((await get(`/series?metric=custom:${MISSING}`)).body.message).toBe('Esa métrica no existe.');
  });

  it('compares two recorded dates and answers 404 when one has no record', async () => {
    const { post, get } = await setup();
    await post({ date: '2026-11-01', weightKg: 72 });
    await post({ date: '2026-11-20', weightKg: 70 });
    const res = await get('/compare?from=2026-11-01&to=2026-11-20');
    expect(res.status).toBe(200);
    expect(res.body.data.rows[0]).toMatchObject({ key: 'weightKg', fromValue: 72, toValue: 70, diff: -2 });
    const missing = await get('/compare?from=2026-11-01&to=2026-11-15');
    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe('No hay registro en esa fecha.');
    expect((await get('/compare?from=2026-11-01')).status).toBe(400);
  });
});

describe('audit', () => {
  it('never stores weights or notes', async () => {
    const { post, cookie, url } = await setup();
    const { id } = (await post({ date: '2026-11-20', weightKg: 73.37, notes: 'nota confidencial' })).body.data;
    await request(app).patch(`${url}/${id}`).set('Cookie', cookie).send({ weightKg: 74.41, notes: 'otra confidencial' });
    await request(app).delete(`${url}/${id}`).set('Cookie', cookie);
    const entries = await AuditLog.find({ module: 'tracking' }).lean();
    expect(entries.map((entry) => entry.action).sort()).toEqual(['measurement.created', 'measurement.deleted', 'measurement.updated']);
    const dump = JSON.stringify(entries);
    for (const secret of ['73.37', '74.41', 'confidencial']) expect(dump).not.toContain(secret);
  });
});
