import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { createTestUser } from '../helpers/authFixtures';
import { createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { buildDietInput, buildPlanInput, buildRoutineInput } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('patient_plan_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  return { cookie, patient, call, url: `/patients/${patient.id}/plans` };
};

describe('authentication and caching', () => {
  it.each([
    ['get', `/patients/${MISSING}/plans`],
    ['post', `/patients/${MISSING}/plans`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { call, url } = await setup();
    for (const res of [await call('post', url, buildPlanInput()), await call('get', url), await call('post', url, {})]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('POST /patients/:id/plans', () => {
  it('creates an empty draft with 201', async () => {
    const { call, url, patient } = await setup();
    const res = await call('post', url, buildPlanInput());
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Plan creado.');
    expect(res.body.data).toMatchObject({
      patientId: patient.id,
      status: 'draft',
      startDate: '2026-12-07',
      endDate: '2026-12-20',
      weekCount: 2,
      isExpired: false,
      copiedFromPlanId: null,
    });
    expect(res.body.data.routine).toEqual({ baseWeek: [], overrides: [] });
    expect(res.body.data).not.toHaveProperty('content');
  });

  it('creates from templates and copies their content', async () => {
    const { call, url } = await setup();
    const exercise = await createTestExercise();
    const routineTpl = (await call('post', '/routine-templates', { name: 'Fuerza', ...buildRoutineInput([exercise.id]) })).body.data;
    const dietTpl = (await call('post', '/diet-templates', { name: 'Definición', ...buildDietInput() })).body.data;
    const res = await call('post', url, buildPlanInput({ routineTemplateId: routineTpl.id, dietTemplateId: dietTpl.id }));
    expect(res.status).toBe(201);
    expect(res.body.data.routine.baseWeek).toHaveLength(2);
    expect(res.body.data.diet.days).toHaveLength(1);
    expect(res.body.data.templateRefs).toEqual({ routineTemplateId: routineTpl.id, dietTemplateId: dietTpl.id });
  });

  it('answers 400 for bad dates and 404 for malformed or missing patients, creating nothing', async () => {
    const { call, url } = await setup();
    const bad = await call('post', url, buildPlanInput({ startDate: '2026-02-30' }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('Escribe una fecha válida.');
    const backwards = await call('post', url, buildPlanInput({ startDate: '2026-12-20', endDate: '2026-12-07' }));
    expect(backwards.body.message).toBe('La fecha de fin debe ser igual o posterior a la de inicio.');
    expect((await call('post', '/patients/nope/plans', buildPlanInput())).status).toBe(404);
    expect((await call('post', `/patients/${MISSING}/plans`, buildPlanInput())).status).toBe(404);
    expect(await Plan.countDocuments()).toBe(0);
  });
});

describe('GET /patients/:id/plans', () => {
  it('lists the history newest first, as summaries', async () => {
    const { call, url } = await setup();
    await call('post', url, buildPlanInput({ title: 'Viejo', startDate: '2026-10-05', endDate: '2026-10-18' }));
    await call('post', url, buildPlanInput({ title: 'Nuevo', startDate: '2026-12-07', endDate: '2026-12-20' }));
    const res = await call('get', url);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Planes cargados.');
    expect(res.body.data.map((plan: { title: string }) => plan.title)).toEqual(['Nuevo', 'Viejo']);
    expect(res.body.data[0]).not.toHaveProperty('routine');
  });

  it('answers 404 for malformed and missing patients', async () => {
    const { call } = await setup();
    expect((await call('get', '/patients/nope/plans')).status).toBe(404);
    expect((await call('get', `/patients/${MISSING}/plans`)).status).toBe(404);
  });
});

describe('deleting the patient', () => {
  it('purges their plans and leaves other patients alone', async () => {
    const { call, url, patient } = await setup();
    const other = await Patient.create(buildPatientInput({ email: 'otro@example.com', phone: '+525587654321' }));
    await call('post', url, buildPlanInput());
    await call('post', `/patients/${other.id}/plans`, buildPlanInput());
    await call('patch', `/patients/${patient.id}/status`, { status: 'inactive' });
    expect((await call('delete', `/patients/${patient.id}`)).status).toBe(200);
    expect(await Plan.countDocuments({ patientId: patient.id })).toBe(0);
    expect(await Plan.countDocuments({ patientId: other.id })).toBe(1);
    expect(await AuditLog.countDocuments({ action: 'patient.deleted' })).toBe(1);
  });
});
