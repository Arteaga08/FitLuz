import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('library_term_routes_test');

const env = createTestEnv();
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const signIn = async () => accessCookie(env, await createTestUser());

const KINDS = [
  { path: '/api/v1/exercise-categories', duplicate: 'Ya tienes una categoría con ese nombre.', audit: 'exercise_category', created: 'Categoría creada.' },
  { path: '/api/v1/exercise-equipment', duplicate: 'Ya tienes un equipo con ese nombre.', audit: 'exercise_equipment', created: 'Equipo creado.' },
] as const;

describe.each(KINDS)('$path', ({ path, duplicate, audit, created }) => {
  it.each([
    ['get', ''],
    ['post', ''],
    ['patch', `/${MISSING}`],
  ] as const)('%s requires a session', async (method, suffix) => {
    const res = await request(app)[method](`${path}${suffix}`).send({});
    expect(res.status).toBe(401);
  });

  it('sends no-store on every answer', async () => {
    const cookie = await signIn();
    const list = await request(app).get(path).set('Cookie', cookie);
    const made = await request(app).post(path).set('Cookie', cookie).send({ name: 'Uno' });
    const invalid = await request(app).post(path).set('Cookie', cookie).send({});
    for (const res of [list, made, invalid]) expect(res.headers['cache-control']).toBe('no-store');
  });

  it('creates with 201, rejects a repeated name with 409 and asks for the name in plain language', async () => {
    const cookie = await signIn();
    const res = await request(app).post(path).set('Cookie', cookie).send({ name: 'Bíceps' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ message: created, data: { name: 'Bíceps', active: true, isCustom: true } });
    const dup = await request(app).post(path).set('Cookie', cookie).send({ name: 'BICEPS' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe(duplicate);
    const blank = await request(app).post(path).set('Cookie', cookie).send({});
    expect(blank.status).toBe(400);
    expect(blank.body.message).toBe('Escribe el nombre.');
  });

  it('lists active terms and shows archived ones only on request', async () => {
    const cookie = await signIn();
    const a = await request(app).post(path).set('Cookie', cookie).send({ name: 'Alfa' });
    await request(app).post(path).set('Cookie', cookie).send({ name: 'Beta' });
    await request(app).patch(`${path}/${a.body.data.id}`).set('Cookie', cookie).send({ active: false });
    const res = await request(app).get(path).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.map((term: { name: string }) => term.name)).toEqual(['Beta']);
    const all = await request(app).get(`${path}?includeArchived=true`).set('Cookie', cookie);
    expect(all.body.data.map((term: { name: string }) => term.name)).toEqual(['Alfa', 'Beta']);
  });

  it('renames, archives and reactivates; the audit trail keeps ids only', async () => {
    const cookie = await signIn();
    const made = await request(app).post(path).set('Cookie', cookie).send({ name: 'Nombre secreto' });
    const id = made.body.data.id as string;
    const renamed = await request(app).patch(`${path}/${id}`).set('Cookie', cookie).send({ name: 'Otro nombre secreto' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.name).toBe('Otro nombre secreto');
    await request(app).patch(`${path}/${id}`).set('Cookie', cookie).send({ active: false });
    const back = await request(app).patch(`${path}/${id}`).set('Cookie', cookie).send({ active: true });
    expect(back.body.data.active).toBe(true);
    const entries = await AuditLog.find({ action: new RegExp(`^${audit}\\.`) }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual([`${audit}.created`, `${audit}.updated`, `${audit}.updated`, `${audit}.updated`]);
    expect(JSON.stringify(entries)).not.toContain('secreto');
  });

  it('answers 404 for a malformed or unknown id and 400 for an empty change', async () => {
    const cookie = await signIn();
    for (const id of ['abc', MISSING]) {
      const res = await request(app).patch(`${path}/${id}`).set('Cookie', cookie).send({ name: 'X' });
      expect(res.status).toBe(404);
    }
    const made = await request(app).post(path).set('Cookie', cookie).send({ name: 'Uno' });
    const empty = await request(app).patch(`${path}/${made.body.data.id}`).set('Cookie', cookie).send({});
    expect(empty.status).toBe(400);
    expect(empty.body.message).toBe('No hay cambios que guardar.');
  });
});
