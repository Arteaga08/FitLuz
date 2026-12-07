import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { buildPlanInput } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('pdf_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const makeApp = (appEnv = env) => buildApp({ env: appEnv, logger: createLogger(appEnv), isDbReady: () => true });
const app = makeApp();

const PATHS = {
  plan: (id: string) => `${BASE}/plans/${id}/pdf`,
  record: (id: string) => `${BASE}/patients/${id}/record.pdf`,
  history: (id: string) => `${BASE}/patients/${id}/measurements/export.pdf`,
};

const readBinary = (res: request.Response, done: (error: Error | null, body: Buffer) => void): void => {
  const stream = res as unknown as NodeJS.ReadableStream;
  const chunks: Buffer[] = [];
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('end', () => done(null, Buffer.concat(chunks)));
};

const setup = async (appEnv = env, target = app) => {
  const cookie = await accessCookie(appEnv, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const download = (path: string) => request(target).get(path).set('Cookie', cookie).buffer(true).parse(readBinary);
  const createPlan = async () =>
    (await request(target).post(`${BASE}/patients/${patient.id}/plans`).set('Cookie', cookie).send(buildPlanInput())).body.data as {
      id: string;
    };
  return { patient, download, createPlan };
};

const expectPdf = (res: request.Response, name: string) => {
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toBe('application/pdf');
  expect(res.headers['content-disposition']).toMatch(new RegExp(`^attachment; filename="${name}-\\d{4}-\\d{2}-\\d{2}\\.pdf"$`));
  expect(res.headers['cache-control']).toBe('no-store');
  expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
};

describe('PDF routes access', () => {
  it.each(Object.entries(PATHS))('the %s PDF requires a session', async (_name, path) => {
    expect((await request(app).get(path(MISSING))).status).toBe(401);
  });

  it.each(Object.entries(PATHS))('the %s PDF answers 404 for a missing and a malformed id', async (_name, path) => {
    const { download } = await setup();
    for (const id of [MISSING, 'nope']) {
      const res = await download(path(id));
      expect(res.status).toBe(404);
      expect(res.headers['cache-control']).toBe('no-store');
    }
    expect(await AuditLog.countDocuments({ module: 'exports' })).toBe(0);
  });
});

describe('PDF downloads', () => {
  it('downloads the plan of the patient and audits it', async () => {
    const { patient, download, createPlan } = await setup();
    const plan = await createPlan();
    expectPdf(await download(PATHS.plan(plan.id)), 'plan');
    expect(await AuditLog.findOne({ action: 'export.plan_pdf' })).toMatchObject({ targetId: plan.id, after: { patientId: patient.id } });
  });

  it('downloads the record and audits it', async () => {
    const { patient, download } = await setup();
    expectPdf(await download(PATHS.record(patient.id)), 'expediente');
    expect(await AuditLog.findOne({ action: 'export.patient_record_pdf' })).toMatchObject({ targetId: patient.id });
  });

  it('downloads the tracking history and audits the count', async () => {
    const { patient, download } = await setup();
    expectPdf(await download(PATHS.history(patient.id)), 'seguimiento');
    expect(await AuditLog.findOne({ action: 'export.measurements_pdf' })).toMatchObject({ targetId: patient.id, after: { count: 0 } });
  });
});

describe('PDF rate limit', () => {
  it('shares 20 per window between the three PDFs, apart from the CSV exports', async () => {
    const limitedEnv = createTestEnv({ RATE_LIMIT_ENABLED: 'true' });
    const limitedApp = makeApp(limitedEnv);
    const { patient, download } = await setup(limitedEnv, limitedApp);
    // Missing ids still count against the limit and cost no render.
    const paths = Object.values(PATHS);
    for (let index = 0; index < 20; index += 1) {
      expect((await download(paths[index % paths.length]!(MISSING))).status).toBe(404);
    }
    for (const path of paths) {
      expect((await download(path(MISSING))).status).toBe(429);
    }
    expect((await download(`${BASE}/patients/${patient.id}/measurements/export.csv`)).status).toBe(200);
  });
});
