import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { createTestUser } from '../helpers/authFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('food_routes_test');

const env = createTestEnv();
const BASE = '/api/v1/foods';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const signIn = async () => accessCookie(env, await createTestUser());

describe('authentication and caching', () => {
  it.each([
    ['get', ''],
    ['post', ''],
    ['patch', `/${MISSING}`],
    ['delete', `/${MISSING}`],
  ] as const)('%s %s requires a session', async (method, suffix) => {
    const res = await request(app)[method](`${BASE}${suffix}`).send({});
    expect(res.status).toBe(401);
  });

  it('sends no-store on every answer', async () => {
    const cookie = await signIn();
    const list = await request(app).get(BASE).set('Cookie', cookie);
    const made = await request(app).post(BASE).set('Cookie', cookie).send({ name: 'Aguacate' });
    const invalid = await request(app).post(BASE).set('Cookie', cookie).send({});
    for (const res of [list, made, invalid]) expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('POST /foods', () => {
  it('creates with 201 and the optional portion', async () => {
    const res = await request(app).post(BASE).set('Cookie', await signIn()).send({ name: 'Aguacate', defaultPortion: '1/2 pieza' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ message: 'Alimento guardado.', data: { name: 'Aguacate', defaultPortion: '1/2 pieza' } });
  });

  it('rejects a repeated name with 409 and a missing name with 400', async () => {
    const cookie = await signIn();
    await request(app).post(BASE).set('Cookie', cookie).send({ name: 'Aguacate' });
    const dup = await request(app).post(BASE).set('Cookie', cookie).send({ name: 'AGUACATE' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Ya tienes ese alimento guardado.');
    const blank = await request(app).post(BASE).set('Cookie', cookie).send({});
    expect(blank.status).toBe(400);
    expect(blank.body.message).toBe('Escribe el nombre del alimento.');
  });
});

describe('GET /foods', () => {
  it('autocompletes by fragment without accents and paginates', async () => {
    const cookie = await signIn();
    for (const name of ['Aguacate', 'Arroz', 'Pollo']) await request(app).post(BASE).set('Cookie', cookie).send({ name });
    const res = await request(app).get(`${BASE}?search=aguac&limit=10`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.map((food: { name: string }) => food.name)).toEqual(['Aguacate']);
    const page = await request(app).get(`${BASE}?limit=2&page=2`).set('Cookie', cookie);
    expect(page.body.data.map((food: { name: string }) => food.name)).toEqual(['Pollo']);
    expect(page.body.meta).toMatchObject({ total: 3, page: 2, limit: 2 });
  });

  it('answers 400 in plain language for a limit above 50', async () => {
    const res = await request(app).get(`${BASE}?limit=51`).set('Cookie', await signIn());
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Revisa los filtros de la búsqueda.');
  });
});

describe('PATCH and DELETE /foods/:id', () => {
  it('edits, deletes for real and keeps names out of the audit trail', async () => {
    const cookie = await signIn();
    const made = await request(app).post(BASE).set('Cookie', cookie).send({ name: 'Nombre secreto' });
    const id = made.body.data.id as string;
    const edited = await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({ defaultPortion: '100 g' });
    expect(edited.body).toMatchObject({ message: 'Alimento guardado.', data: { defaultPortion: '100 g' } });
    const removed = await request(app).delete(`${BASE}/${id}`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.message).toBe('Alimento eliminado.');
    expect((await request(app).get(BASE).set('Cookie', cookie)).body.data).toEqual([]);
    const entries = await AuditLog.find({ action: /^food\./ }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual(['food.created', 'food.updated', 'food.deleted']);
    expect(JSON.stringify(entries)).not.toContain('secreto');
    expect(JSON.stringify(entries)).not.toContain('100 g');
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const cookie = await signIn();
    for (const id of ['abc', MISSING]) {
      expect((await request(app).patch(`${BASE}/${id}`).set('Cookie', cookie).send({ name: 'X' })).status).toBe(404);
      expect((await request(app).delete(`${BASE}/${id}`).set('Cookie', cookie)).status).toBe(404);
    }
  });

  it('answers 409 when renaming onto an existing food', async () => {
    const cookie = await signIn();
    await request(app).post(BASE).set('Cookie', cookie).send({ name: 'Arroz' });
    const other = await request(app).post(BASE).set('Cookie', cookie).send({ name: 'Frijol' });
    const res = await request(app).patch(`${BASE}/${other.body.data.id}`).set('Cookie', cookie).send({ name: 'arroz' });
    expect(res.status).toBe(409);
  });
});
