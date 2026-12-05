import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { createTestUser } from '../helpers/authFixtures';
import { createTestLabel } from '../helpers/calendarFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('calendar_label_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const call = (method: 'get' | 'post' | 'patch', path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  return { call };
};

describe('authentication and caching', () => {
  it.each([
    ['get', '/calendar-labels'],
    ['post', '/calendar-labels'],
    ['patch', `/calendar-labels/${MISSING}`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { call } = await setup();
    for (const res of [await call('post', '/calendar-labels', { name: 'Uno' }), await call('get', '/calendar-labels'), await call('post', '/calendar-labels', {})]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('POST /calendar-labels', () => {
  it('creates a label with 201 and a default color', async () => {
    const { call } = await setup();
    const res = await call('post', '/calendar-labels', { name: 'Taller', color: '#112233' });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Etiqueta creada.');
    expect(res.body.data).toMatchObject({ name: 'Taller', color: '#112233', active: true, isCustom: true });
    expect((await call('post', '/calendar-labels', { name: 'Sin color' })).body.data.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('answers 409 for a repeated name (ignoring case and accents) and 400 for bad input', async () => {
    const { call } = await setup();
    await call('post', '/calendar-labels', { name: 'Revisión' });
    const dup = await call('post', '/calendar-labels', { name: 'revision' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Ya tienes una etiqueta con ese nombre.');
    expect((await call('post', '/calendar-labels', {})).status).toBe(400);
    expect((await call('post', '/calendar-labels', { name: 'X', color: 'rojo' })).body.message).toBe('Elige un color válido.');
  });
});

describe('GET /calendar-labels', () => {
  it('hides archived labels unless asked', async () => {
    const { call } = await setup();
    await createTestLabel({ name: 'Activa' });
    await createTestLabel({ name: 'Archivada', active: false });
    const res = await call('get', '/calendar-labels');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Etiquetas cargadas.');
    expect(res.body.data.map((label: { name: string }) => label.name)).toEqual(['Activa']);
    const all = await call('get', '/calendar-labels?includeArchived=true');
    expect(all.body.data).toHaveLength(2);
  });
});

describe('PATCH /calendar-labels/:id', () => {
  it('renames, recolors and archives', async () => {
    const { call } = await setup();
    const label = await createTestLabel({ name: 'Vieja' });
    const res = await call('patch', `/calendar-labels/${label.id}`, { name: 'Nueva', color: '#AABBCC', active: false });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Etiqueta guardada.');
    expect(res.body.data).toMatchObject({ name: 'Nueva', color: '#AABBCC', active: false });
  });

  it('answers 404 for malformed and missing ids, 400 for an empty body and 409 for a taken name', async () => {
    const { call } = await setup();
    const label = await createTestLabel({ name: 'Una' });
    await createTestLabel({ name: 'Otra' });
    expect((await call('patch', '/calendar-labels/nope', { name: 'X' })).status).toBe(404);
    expect((await call('patch', `/calendar-labels/${MISSING}`, { name: 'X' })).status).toBe(404);
    expect((await call('patch', `/calendar-labels/${label.id}`, {})).status).toBe(400);
    expect((await call('patch', `/calendar-labels/${label.id}`, { name: 'otra' })).status).toBe(409);
  });
});

describe('audit', () => {
  it('records ids and field names, never the label name', async () => {
    const { call } = await setup();
    const created = await call('post', '/calendar-labels', { name: 'Nombre secreto' });
    await call('patch', `/calendar-labels/${created.body.data.id}`, { name: 'Otro secreto' });
    const audit = JSON.stringify(await AuditLog.find().lean());
    expect(audit).toContain('calendar_label.created');
    expect(audit).toContain('calendar_label.updated');
    expect(audit).not.toContain('secreto');
  });
});
