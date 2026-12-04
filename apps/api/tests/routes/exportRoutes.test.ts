import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { createPatientService } from '../../src/services/patientService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { createTestUser } from '../helpers/authFixtures';
import { TEST_ACTOR, accessCookie, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('export_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const makeApp = (appEnv = env) => buildApp({ env: appEnv, logger: createLogger(appEnv), isDbReady: () => true });
const app = makeApp();
const signIn = async (appEnv = env) => accessCookie(appEnv, await createTestUser());

describe('GET /patients/export.csv', () => {
  it('requires a session', async () => {
    expect((await request(app).get(`${BASE}/patients/export.csv`)).status).toBe(401);
  });

  it('downloads a CSV with BOM, attachment name and no-store, and no clinical text', async () => {
    const cookie = await signIn();
    const clinical = createPatientService({
      cipher: createFieldCipher(env.encryptionKey, 'clinical'),
      audit: createTestAudit(),
      logger: createSilentLogger(),
      currentNoticeVersion: async () => null,
      cascades: [],
    });
    await clinical.create(buildPatientInput({ allergies: 'ALERGIA-SECRETA' }), TEST_ACTOR);
    const res = await request(app).get(`${BASE}/patients/export.csv`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="pacientes-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text.startsWith('﻿"Nombre"')).toBe(true);
    expect(res.text).toContain('María');
    expect(res.text).not.toContain('SECRETA');
    expect(await AuditLog.findOne({ action: 'export.patients_csv' })).toMatchObject({ after: { count: 1 } });
  });

  it('is not shadowed by /patients/:id and applies the list filters', async () => {
    const cookie = await signIn();
    await Patient.create(buildPatientInput({ firstName: 'Ana' }));
    await Patient.create(buildPatientInput({ firstName: 'Beto', status: 'inactive' }));
    const res = await request(app).get(`${BASE}/patients/export.csv?status=inactive`).set('Cookie', cookie);
    expect(res.text).toContain('Beto');
    expect(res.text).not.toContain('Ana');
    expect((await request(app).get(`${BASE}/patients/export.csv?status=x`).set('Cookie', cookie)).status).toBe(400);
  });
});

describe('GET /patients/:id/measurements/export.csv', () => {
  it('requires a session and answers 404 for a missing patient', async () => {
    expect((await request(app).get(`${BASE}/patients/${MISSING}/measurements/export.csv`)).status).toBe(401);
    const cookie = await signIn();
    expect((await request(app).get(`${BASE}/patients/${MISSING}/measurements/export.csv`).set('Cookie', cookie)).status).toBe(404);
    expect((await request(app).get(`${BASE}/patients/nope/measurements/export.csv`).set('Cookie', cookie)).status).toBe(404);
  });

  it('downloads the history as CSV and audits the count', async () => {
    const cookie = await signIn();
    const patient = await Patient.create(buildPatientInput());
    const url = `${BASE}/patients/${patient.id}/measurements`;
    await request(app).post(url).set('Cookie', cookie).send({ date: '2026-11-01', weightKg: 72 });
    await request(app).post(url).set('Cookie', cookie).send({ date: '2026-11-20', weightKg: 70, notes: '=SUMA(1)' });
    const res = await request(app).get(`${url}/export.csv`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="seguimiento-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers['content-disposition']).not.toContain('María');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text.startsWith('﻿"Fecha"')).toBe(true);
    expect(res.text).toContain(`"'=SUMA(1)"`);
    expect(await Measurement.countDocuments()).toBe(2);
    expect(await AuditLog.findOne({ action: 'export.measurements_csv' })).toMatchObject({ targetId: patient.id, after: { count: 2 } });
  });
});

describe('export rate limit', () => {
  it('shares one limit of 10 per window between both exports and then answers 429', async () => {
    const limitedEnv = createTestEnv({ RATE_LIMIT_ENABLED: 'true' });
    const limitedApp = makeApp(limitedEnv);
    const cookie = await signIn(limitedEnv);
    const patient = await Patient.create(buildPatientInput());
    for (let index = 0; index < 5; index += 1) {
      expect((await request(limitedApp).get(`${BASE}/patients/export.csv`).set('Cookie', cookie)).status).toBe(200);
      expect((await request(limitedApp).get(`${BASE}/patients/${patient.id}/measurements/export.csv`).set('Cookie', cookie)).status).toBe(200);
    }
    const blocked = await request(limitedApp).get(`${BASE}/patients/export.csv`).set('Cookie', cookie);
    expect(blocked.status).toBe(429);
    expect(blocked.body.status).toBe('error');
    const blockedOther = await request(limitedApp).get(`${BASE}/patients/${patient.id}/measurements/export.csv`).set('Cookie', cookie);
    expect(blockedOther.status).toBe(429);
  });
});
