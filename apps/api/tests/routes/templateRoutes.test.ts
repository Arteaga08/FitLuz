import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { DietTemplate } from '../../src/models/DietTemplate';
import { RoutineTemplate } from '../../src/models/RoutineTemplate';
import { createTestUser } from '../helpers/authFixtures';
import { createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { buildDietInput, buildRoutineInput } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('template_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const exercise = await createTestExercise({ name: 'Sentadilla secreta' });
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  return { call, exercise };
};

const KINDS = [
  { path: '/routine-templates', model: RoutineTemplate },
  { path: '/diet-templates', model: DietTemplate },
] as const;

describe.each(KINDS)('$path', ({ path, model }) => {
  it.each(['get', 'post'] as const)('%s requires a session', async (method) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it.each(['get', 'patch', 'delete'] as const)('%s /:id requires a session', async (method) => {
    expect((await request(app)[method](`${BASE}${path}/${MISSING}`).send({})).status).toBe(401);
  });

  const content = (exerciseId: string) => (path === '/routine-templates' ? buildRoutineInput([exerciseId]) : buildDietInput());

  it('creates, reads, lists, edits and deletes with no-store', async () => {
    const { call, exercise } = await setup();
    const created = await call('post', path, { name: 'Mi plantilla', ...content(exercise.id) });
    expect(created.status).toBe(201);
    expect(created.body.message).toBe('Plantilla guardada.');
    expect(created.headers['cache-control']).toBe('no-store');
    const id = created.body.data.id as string;
    expect((await call('get', `${path}/${id}`)).body.data.name).toBe('Mi plantilla');
    const list = await call('get', `${path}?search=mi`);
    expect(list.body.message).toBe('Plantillas cargadas.');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta).toBeDefined();
    const edited = await call('patch', `${path}/${id}`, { name: 'Renombrada' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.name).toBe('Renombrada');
    const removed = await call('delete', `${path}/${id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.message).toBe('Plantilla eliminada.');
    expect(await model.countDocuments()).toBe(0);
  });

  it('answers 409 for a repeated name, ignoring case and accents', async () => {
    const { call } = await setup();
    await call('post', path, { name: 'Definición' });
    const res = await call('post', path, { name: 'definicion' });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Ya tienes una plantilla con ese nombre.');
  });

  it('answers 400 in plain language and 404 for malformed or missing ids', async () => {
    const { call } = await setup();
    const bad = await call('post', path, {});
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('Escribe el nombre de la plantilla.');
    for (const [method, id] of [['get', 'nope'], ['get', MISSING], ['patch', MISSING], ['delete', MISSING]] as const) {
      const res = await call(method, `${path}/${id}`, method === 'patch' ? { name: 'x' } : undefined);
      expect(res.status).toBe(404);
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });

  it('keeps names and content out of the audit log', async () => {
    const { call, exercise } = await setup();
    await call('post', path, { name: 'Nombre confidencial', ...content(exercise.id) });
    const audit = JSON.stringify(await AuditLog.find().lean());
    for (const secret of ['confidencial', 'Sentadilla secreta', 'Avena']) expect(audit).not.toContain(secret);
  });
});
