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
import { buildDietInput, buildPlanInput, buildRoutineInput, buildSeries } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('plan_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const exercise = await createTestExercise({ name: 'Sentadilla secreta' });
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  const createPlan = async (overrides: Record<string, unknown> = {}) =>
    (await call('post', `/patients/${patient.id}/plans`, buildPlanInput(overrides))).body.data as { id: string };
  return { cookie, patient, exercise, call, createPlan };
};

describe('authentication and caching', () => {
  it.each([
    ['get', `/plans/${MISSING}`],
    ['patch', `/plans/${MISSING}`],
    ['delete', `/plans/${MISSING}`],
    ['get', `/plans/${MISSING}/weeks/1`],
    ['post', `/plans/${MISSING}/activate`],
    ['post', `/plans/${MISSING}/archive`],
    ['post', `/plans/${MISSING}/duplicate`],
    ['post', `/plans/${MISSING}/apply-template`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    for (const res of [await call('get', `/plans/${plan.id}`), await call('get', `/plans/${MISSING}`), await call('patch', `/plans/${plan.id}`)]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('plan detail, edit and delete', () => {
  it('answers 404 for a malformed and for a missing plan', async () => {
    const { call } = await setup();
    for (const path of ['/plans/nope', `/plans/${MISSING}`, `/plans/${MISSING}/weeks/1`]) {
      expect((await call('get', path)).status).toBe(404);
    }
    expect((await call('post', `/plans/nope/activate`)).status).toBe(404);
    expect((await call('delete', `/plans/${MISSING}`)).status).toBe(404);
  });

  it('edits the routine and the diet, ignoring the snapshots sent by the client', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan();
    const routine = buildRoutineInput([exercise.id]);
    routine.baseWeek[0]!.exercises[0] = { ...routine.baseWeek[0]!.exercises[0]!, nameSnapshot: 'Falso' } as never;
    const res = await call('patch', `/plans/${plan.id}`, { routine, diet: buildDietInput(), title: 'Nuevo título' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Plan guardado.');
    expect(res.body.data.title).toBe('Nuevo título');
    expect(res.body.data.routine.baseWeek[0].exercises[0].nameSnapshot).toBe('Sentadilla secreta');
    expect(res.body.data.diet.days[0].meals[0].name).toBe('Desayuno');
    expect(res.body.data).not.toHaveProperty('content');
  });

  it('answers 400 in plain language and 409 for an archived plan', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    const bad = await call('patch', `/plans/${plan.id}`, {});
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('No hay cambios que guardar.');
    await call('post', `/plans/${plan.id}/archive`);
    const archived = await call('patch', `/plans/${plan.id}`, { title: 'Otro' });
    expect(archived.status).toBe(409);
    expect(archived.body.message).toBe('Este plan está archivado; duplícalo para usarlo de nuevo.');
  });

  it('saves the dish of a meal, keeps it in a copy and leaves it out when empty', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    const meal = (name: string, dish: string) => ({ name, dish, items: [], notes: '' });
    const diet = { days: [{ weekday: 'mon', meals: [meal('Desayuno', '  Avocado toast '), meal('Cena', '')] }], notes: '' };
    expect((await call('patch', `/plans/${plan.id}`, { diet })).status).toBe(200);
    const copy = await call('post', `/plans/${plan.id}/duplicate`, buildPlanInput());
    for (const id of [plan.id, copy.body.data.id]) {
      const [breakfast, dinner] = (await call('get', `/plans/${id}`)).body.data.diet.days[0].meals;
      expect(breakfast.dish).toBe('Avocado toast');
      expect(dinner).not.toHaveProperty('dish');
    }
    const long = { days: [{ weekday: 'mon', meals: [meal('Cena', 'x'.repeat(81))] }], notes: '' };
    expect((await call('patch', `/plans/${plan.id}`, { diet: long })).body.message).toContain('platillo');
  });

  it('keeps the dish in a diet template', async () => {
    const { call, createPlan } = await setup();
    const days = [{ weekday: 'mon', meals: [{ name: 'Cena', dish: 'Quesadilla', items: [] }] }];
    const template = await call('post', '/diet-templates', { name: 'Base', days });
    const plan = await createPlan({ dietTemplateId: template.body.data.id });
    expect((await call('get', `/plans/${plan.id}`)).body.data.diet.days[0].meals[0].dish).toBe('Quesadilla');
  });

  it('saves a routine with sets of every type and reads it back', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan();
    const series = ['warmup', 'working', 'failure', 'drop'].map((type) => ({ type, reps: '10', load: '40 kg' }));
    const routine = { baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises: [{ exerciseId: exercise.id, series, rest: 90 }] }], overrides: [] };
    expect((await call('patch', `/plans/${plan.id}`, { routine })).status).toBe(200);
    const read = await call('get', `/plans/${plan.id}`);
    expect(read.body.data.routine.baseWeek[0].exercises[0]).toMatchObject({ series, rest: 90 });
  });

  it('accepts a ~80 kb plan and answers 413 above 128 kb', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan();
    const session = (weekday: string) => ({
      weekday,
      title: 'Sesión',
      exercises: Array.from({ length: 30 }, () => ({
        exerciseId: exercise.id,
        series: buildSeries(4, { load: '40 kg' }),
        notes: 'n'.repeat(250),
      })),
    });
    const big = { baseWeek: ['mon', 'tue', 'wed', 'thu', 'fri'].map(session), overrides: [] };
    const size = JSON.stringify({ routine: big }).length;
    expect(size).toBeGreaterThan(64 * 1024);
    expect(size).toBeLessThan(120_000);
    expect((await call('patch', `/plans/${plan.id}`, { routine: big })).status).toBe(200);
    const huge = { notes: 'x'.repeat(140_000) };
    expect((await call('patch', `/plans/${plan.id}`, huge)).status).toBe(413);
  });

  it('deletes a plan for real', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    const res = await call('delete', `/plans/${plan.id}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Plan eliminado.');
    expect(await Plan.countDocuments()).toBe(0);
  });
});

describe('effective week', () => {
  it('returns the base session and the override of the week', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan({ startDate: '2026-12-07', endDate: '2026-12-27' });
    const routine = buildRoutineInput([exercise.id], {
      overrides: [{ weekNumber: 3, weekday: 'wed', session: null }],
    });
    await call('patch', `/plans/${plan.id}`, { routine });
    const week2 = (await call('get', `/plans/${plan.id}/weeks/2`)).body.data;
    const week3 = (await call('get', `/plans/${plan.id}/weeks/3`)).body.data;
    expect(week2.days).toHaveLength(7);
    expect(week2.days[2]).toMatchObject({ weekday: 'wed', isOverride: false });
    expect(week2.days[2].session.title).toBe('Pecho');
    expect(week3.days[2]).toMatchObject({ weekday: 'wed', isOverride: true, session: null });
  });

  it('answers 404 for a week outside the plan or not a number', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    for (const n of ['0', '3', '99', 'x']) {
      expect((await call('get', `/plans/${plan.id}/weeks/${n}`)).status).toBe(404);
    }
  });
});

describe('lifecycle', () => {
  it('activating archives the previous active plan', async () => {
    const { call, createPlan } = await setup();
    const first = await createPlan();
    const second = await createPlan({ title: 'Otro' });
    const activated = await call('post', `/plans/${first.id}/activate`);
    expect(activated.status).toBe(200);
    expect(activated.body.message).toBe('Plan activado.');
    expect(activated.body.data.status).toBe('active');
    await call('post', `/plans/${second.id}/activate`);
    expect((await call('get', `/plans/${first.id}`)).body.data.status).toBe('archived');
    expect((await call('get', `/plans/${second.id}`)).body.data.status).toBe('active');
  });

  it('answers 409 when activating a plan that is not a draft', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    await call('post', `/plans/${plan.id}/activate`);
    const res = await call('post', `/plans/${plan.id}/activate`);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Solo se puede activar un borrador.');
  });

  it('archives a plan', async () => {
    const { call, createPlan } = await setup();
    const plan = await createPlan();
    const res = await call('post', `/plans/${plan.id}/archive`);
    expect(res.body.message).toBe('Plan archivado.');
    expect(res.body.data.status).toBe('archived');
  });

  it('duplicates into a draft with new dates and without overrides', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan();
    await call('patch', `/plans/${plan.id}`, {
      routine: buildRoutineInput([exercise.id], { overrides: [{ weekNumber: 1, weekday: 'wed', session: null }] }),
    });
    const res = await call('post', `/plans/${plan.id}/duplicate`, { startDate: '2027-01-04', endDate: '2027-01-17' });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Plan duplicado.');
    expect(res.body.data).toMatchObject({ status: 'draft', copiedFromPlanId: plan.id, startDate: '2027-01-04' });
    expect(res.body.data.routine.overrides).toEqual([]);
    expect(res.body.data.routine.baseWeek).toHaveLength(2);
  });

  it('applies a routine template and a diet template', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan();
    const routineTpl = (await call('post', '/routine-templates', { name: 'Fuerza', ...buildRoutineInput([exercise.id]) })).body.data;
    const dietTpl = (await call('post', '/diet-templates', { name: 'Definición', ...buildDietInput() })).body.data;
    const routine = await call('post', `/plans/${plan.id}/apply-template`, { kind: 'routine', templateId: routineTpl.id });
    expect(routine.status).toBe(200);
    expect(routine.body.message).toBe('Plantilla aplicada.');
    expect(routine.body.data.routine.baseWeek).toHaveLength(2);
    const diet = await call('post', `/plans/${plan.id}/apply-template`, { kind: 'diet', templateId: dietTpl.id });
    expect(diet.body.data.diet.days).toHaveLength(1);
    expect(diet.body.data.templateRefs).toEqual({ routineTemplateId: routineTpl.id, dietTemplateId: dietTpl.id });
    const gone = await call('post', `/plans/${plan.id}/apply-template`, { kind: 'diet', templateId: MISSING });
    expect(gone.status).toBe(400);
    expect(gone.body.message).toBe('Esa plantilla ya no existe.');
  });
});

describe('privacy', () => {
  it('keeps titles, exercise names and foods out of the audit log and the stored content', async () => {
    const { call, createPlan, exercise } = await setup();
    const plan = await createPlan({ title: 'Título confidencial' });
    await call('patch', `/plans/${plan.id}`, { routine: buildRoutineInput([exercise.id]), diet: buildDietInput(), title: 'Título confidencial 2' });
    await call('post', `/plans/${plan.id}/activate`);
    const audit = JSON.stringify(await AuditLog.find().lean());
    for (const secret of ['confidencial', 'Sentadilla secreta', 'Avena', 'Pollo', 'Desayuno']) {
      expect(audit).not.toContain(secret);
    }
    const stored = (await Plan.findById(plan.id).lean())!;
    expect(stored.content.startsWith('v1:')).toBe(true);
    expect(stored.content).not.toContain('Avena');
  });
});
