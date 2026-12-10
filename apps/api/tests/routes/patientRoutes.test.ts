import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Patient } from '../../src/models/Patient';
import { PrivacyNotice } from '../../src/models/PrivacyNotice';
import { createTestUser } from '../helpers/authFixtures';
import { NOTICE_TEXT, accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('patient_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const signIn = async () => accessCookie(env, await createTestUser());

const newPatient = (overrides: Record<string, unknown> = {}) => ({
  firstName: 'María',
  lastName: 'Pérez',
  phone: '+52 55 1234 5678',
  email: 'maria@example.com',
  birthDate: '1990-05-14',
  sex: 'female',
  heightCm: 165,
  goal: 'Bajar de peso',
  allergies: 'Nueces',
  ...overrides,
});

const createPatient = async (cookie: string, overrides: Record<string, unknown> = {}) => {
  const res = await request(app).post(`${BASE}/patients`).set('Cookie', cookie).send(newPatient(overrides));
  expect(res.status).toBe(201);
  return res.body.data as { id: string };
};

describe('authentication', () => {
  it.each([
    ['get', '/settings'],
    ['patch', '/settings'],
    ['get', '/tags'],
    ['post', '/tags'],
    ['get', '/patients'],
    ['post', '/patients'],
    ['get', '/patients/64b7f0c2a1b2c3d4e5f60718'],
    ['patch', '/patients/64b7f0c2a1b2c3d4e5f60718'],
    ['patch', '/patients/64b7f0c2a1b2c3d4e5f60718/status'],
    ['delete', '/patients/64b7f0c2a1b2c3d4e5f60718'],
    ['post', '/patients/64b7f0c2a1b2c3d4e5f60718/consent-link'],
    ['get', '/patients/64b7f0c2a1b2c3d4e5f60718/consents'],
    ['get', '/privacy-notices'],
    ['post', '/privacy-notices'],
  ] as const)('%s %s requires a session', async (method, path) => {
    const res = await request(app)[method](`${BASE}${path}`).send({});
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ status: 'error', message: 'Inicia sesión para continuar.' });
  });
});

describe('settings', () => {
  it('reads defaults, updates and keeps the logo read-only', async () => {
    const cookie = await signIn();
    const initial = await request(app).get(`${BASE}/settings`).set('Cookie', cookie);
    expect(initial.body.data).toMatchObject({ clinicName: '', primaryColor: null, logo: null });
    const res = await request(app)
      .patch(`${BASE}/settings`)
      .set('Cookie', cookie)
      .send({ clinicName: 'Consultorio Luz', primaryColor: '#112233', logo: 'http://evil' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ clinicName: 'Consultorio Luz', primaryColor: '#112233', logo: null });
  });

  it('answers 400 with a plain message for an invalid color', async () => {
    const res = await request(app).patch(`${BASE}/settings`).set('Cookie', await signIn()).send({ primaryColor: 'azul' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('El color debe verse así: #1A2B3C.');
  });
});

describe('tags', () => {
  it('creates, lists, renames and deletes, with a friendly duplicate error', async () => {
    const cookie = await signIn();
    const created = await request(app).post(`${BASE}/tags`).set('Cookie', cookie).send({ name: 'Embarazo' });
    expect(created.status).toBe(201);
    const id = created.body.data.id as string;
    const duplicate = await request(app).post(`${BASE}/tags`).set('Cookie', cookie).send({ name: 'EMBARAZO' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe('Ya tienes una etiqueta con ese nombre.');
    const renamed = await request(app).patch(`${BASE}/tags/${id}`).set('Cookie', cookie).send({ name: 'Lactancia' });
    expect(renamed.body.data.name).toBe('Lactancia');
    expect((await request(app).get(`${BASE}/tags`).set('Cookie', cookie)).body.data).toHaveLength(1);
    expect((await request(app).delete(`${BASE}/tags/${id}`).set('Cookie', cookie)).status).toBe(200);
  });

  it('answers 404 for malformed and unknown tag ids', async () => {
    const cookie = await signIn();
    expect((await request(app).patch(`${BASE}/tags/abc`).set('Cookie', cookie).send({ name: 'x' })).status).toBe(404);
    expect((await request(app).delete(`${BASE}/tags/64b7f0c2a1b2c3d4e5f60718`).set('Cookie', cookie)).status).toBe(404);
  });
});

describe('patients', () => {
  it('creates a patient and returns the detail with decrypted clinical fields and no-store', async () => {
    const cookie = await signIn();
    const res = await request(app).post(`${BASE}/patients`).set('Cookie', cookie).send(newPatient());
    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({ phone: '+525512345678', allergies: 'Nueces', consentStatus: 'pending' });
    const detail = await request(app).get(`${BASE}/patients/${res.body.data.id}`).set('Cookie', cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.allergies).toBe('Nueces');
  });

  it('stores clinical data encrypted and never sends ciphertext to the client', async () => {
    const cookie = await signIn();
    const { id } = await createPatient(cookie, { notes: 'privado' });
    const raw = await Patient.collection.findOne({});
    expect(String(raw?.notes)).toMatch(/^v1:/);
    expect(JSON.stringify(raw)).not.toContain('privado');
    const list = await request(app).get(`${BASE}/patients`).set('Cookie', cookie);
    expect(JSON.stringify(list.body)).not.toMatch(/v1:|Nueces|privado/);
    const detail = await request(app).get(`${BASE}/patients/${id}`).set('Cookie', cookie);
    expect(JSON.stringify(detail.body)).not.toMatch(/v1:[0-9a-f]/);
  });

  it('lists with search, filters and pagination metadata', async () => {
    const cookie = await signIn();
    await createPatient(cookie, { firstName: 'Ángela', lastName: 'Ruiz' });
    await createPatient(cookie, { firstName: 'Beto', lastName: 'Mora' });
    const res = await request(app).get(`${BASE}/patients?search=angela&status=active&limit=10`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { firstName: string }) => p.firstName)).toEqual(['Ángela']);
    expect(res.body.meta).toEqual({ total: 1, page: 1, limit: 10, pages: 1 });
    // The list shows the goal; clinical fields never travel in it.
    expect(res.body.data[0].goal).toBe('Bajar de peso');
    expect(res.body.data[0]).not.toHaveProperty('allergies');
    expect((await request(app).get(`${BASE}/patients?sort=password`).set('Cookie', cookie)).status).toBe(400);
  });

  it('answers 400 with plain messages for invalid input', async () => {
    const res = await request(app).post(`${BASE}/patients`).set('Cookie', await signIn()).send({ firstName: 'Ana' });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Escribe los apellidos.');
  });

  it('ignores status and consent sent on create or update (mass assignment)', async () => {
    const cookie = await signIn();
    const { id } = await createPatient(cookie, { status: 'inactive', consent: { noticeVersion: 9, acceptedAt: '2020-01-01' } });
    const detail = (await request(app).get(`${BASE}/patients/${id}`).set('Cookie', cookie)).body.data;
    expect(detail.status).toBe('active');
    expect(detail.consent).toBeNull();
    await request(app).patch(`${BASE}/patients/${id}`).set('Cookie', cookie).send({ goal: 'x', status: 'inactive' });
    expect((await Patient.findById(id))?.status).toBe('active');
  });

  it('updates, changes the status and refuses to delete an active patient', async () => {
    const cookie = await signIn();
    const { id } = await createPatient(cookie);
    const updated = await request(app).patch(`${BASE}/patients/${id}`).set('Cookie', cookie).send({ goal: 'Ganar masa', allergies: '' });
    expect(updated.body.data).toMatchObject({ goal: 'Ganar masa', allergies: '' });
    const active = await request(app).delete(`${BASE}/patients/${id}`).set('Cookie', cookie);
    expect(active.status).toBe(409);
    expect(active.body.message).toBe('Para eliminar a un paciente primero márcalo como inactivo.');
    const status = await request(app).patch(`${BASE}/patients/${id}/status`).set('Cookie', cookie).send({ status: 'inactive' });
    expect(status.body.data.status).toBe('inactive');
    expect((await request(app).delete(`${BASE}/patients/${id}`).set('Cookie', cookie)).status).toBe(200);
    expect(await Patient.countDocuments()).toBe(0);
  });

  it.each([
    ['get', '/patients/abc'],
    ['get', '/patients/64b7f0c2a1b2c3d4e5f60718'],
    ['patch', '/patients/abc'],
    ['patch', '/patients/64b7f0c2a1b2c3d4e5f60718/status'],
    ['delete', '/patients/64b7f0c2a1b2c3d4e5f60718'],
    ['post', '/patients/abc/consent-link'],
    ['get', '/patients/64b7f0c2a1b2c3d4e5f60718/consents'],
  ] as const)('%s %s answers 404', async (method, path) => {
    const res = await request(app)[method](`${BASE}${path}`).set('Cookie', await signIn()).send({ status: 'active', goal: 'x' });
    expect(res.status).toBe(404);
  });

  it('audits the operations without personal or clinical data', async () => {
    const cookie = await signIn();
    await createPatient(cookie, { notes: 'secretisimo' });
    const text = JSON.stringify(await AuditLog.find({ module: 'patients' }));
    expect(text).toContain('patient.created');
    expect(text).not.toMatch(/María|secretisimo|5512345678|maria@example/);
  });
});

describe('privacy notices and consent links', () => {
  it('refuses a link before a notice exists, then issues it after publishing', async () => {
    const cookie = await signIn();
    const { id } = await createPatient(cookie);
    const before = await request(app).post(`${BASE}/patients/${id}/consent-link`).set('Cookie', cookie);
    expect(before.status).toBe(409);
    const published = await request(app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: NOTICE_TEXT });
    expect(published.status).toBe(201);
    const link = await request(app).post(`${BASE}/patients/${id}/consent-link`).set('Cookie', cookie);
    expect(link.status).toBe(200);
    expect(link.headers['cache-control']).toBe('no-store');
    expect(link.body.data.url).toMatch(/^http:\/\/localhost:3000\/consentimiento\/[a-f0-9]{64}$/);
    expect((await request(app).get(`${BASE}/patients/${id}/consents`).set('Cookie', cookie)).body.data).toEqual([]);
  });

  it('lists published versions without the text', async () => {
    const cookie = await signIn();
    await request(app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: NOTICE_TEXT });
    const list = await request(app).get(`${BASE}/privacy-notices`).set('Cookie', cookie);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).not.toHaveProperty('text');
  });

  it('accepts a notice bigger than 10 kb on this route only (64 kb parser)', async () => {
    const cookie = await signIn();
    const big = 'Aviso de privacidad. '.repeat(1000);
    const res = await request(app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: big });
    expect(res.status).toBe(201);
    expect(await PrivacyNotice.countDocuments()).toBe(1);
    const tooBig = await request(app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: 'x'.repeat(70_000) });
    expect(tooBig.status).toBe(413);
    const elsewhere = await request(app).post(`${BASE}/tags`).set('Cookie', cookie).send({ name: 'x'.repeat(11_000) });
    expect(elsewhere.status).toBe(413);
  });
});
