import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { createTestAppointment } from '../helpers/calendarFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('charge_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const get = (path: string) => request(app).get(`${BASE}${path}`).set('Cookie', cookie);
  return { get, patient };
};

describe('authentication and caching', () => {
  it('requires a session', async () => {
    expect((await request(app).get(`${BASE}/charges`)).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { get } = await setup();
    expect((await get('/charges')).headers['cache-control']).toBe('no-store');
    expect((await get('/charges?status=x')).headers['cache-control']).toBe('no-store');
  });
});

describe('GET /charges', () => {
  it('lists pending charges (attended, unpaid, with a fee) with the patient name and the total', async () => {
    const { get, patient } = await setup();
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 80000, startAt: '2026-01-10T16:00:00.000Z' });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 50000, startAt: '2026-02-10T16:00:00.000Z' });
    await createTestAppointment(patient.id, { status: 'confirmed', feeCents: 90000 });
    await createTestAppointment(patient.id, { status: 'cancelled', feeCents: 90000 });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 0 });
    const res = await get('/charges?status=pending');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Cobros cargados.');
    expect(res.body.data.pendingCents).toBe(130000);
    expect(res.body.data.items.map((row: { feeCents: number }) => row.feeCents)).toEqual([50000, 80000]);
    expect(res.body.data.items[0]).toMatchObject({ patientId: patient.id, patientName: `${patient.firstName} ${patient.lastName}`, status: 'attended', paymentStatus: 'pending' });
    expect(res.body.data.meta).toMatchObject({ total: 2, page: 1 });
  });

  it('never carries a title, notes or content', async () => {
    const { get, patient } = await setup();
    await createTestAppointment(patient.id, { status: 'attended', title: 'Título reservado', notes: 'Nota reservada' });
    const res = await get('/charges');
    expect(JSON.stringify(res.body)).not.toMatch(/reservad|content|title|notes/);
  });

  it('lists paid charges in any status, advance payments included', async () => {
    const { get, patient } = await setup();
    await createTestAppointment(patient.id, { status: 'confirmed', feeCents: 80000, paymentStatus: 'paid', paidAt: new Date() });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 50000, paymentStatus: 'paid', paidAt: new Date() });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 30000 });
    const paid = await get('/charges?status=paid');
    expect(paid.body.data.items).toHaveLength(2);
    expect(paid.body.data.pendingCents).toBe(0);
    const both = await get('/charges');
    expect(both.body.data.items).toHaveLength(3);
    expect(both.body.data.pendingCents).toBe(30000);
  });

  it('filters by patient and by day range', async () => {
    const { get, patient } = await setup();
    const other = await Patient.create(buildPatientInput({ email: 'otro@example.com', phone: '+525587654321' }));
    await createTestAppointment(patient.id, { status: 'attended', startAt: '2026-01-10T16:00:00.000Z' });
    await createTestAppointment(patient.id, { status: 'attended', startAt: '2026-03-10T16:00:00.000Z' });
    await createTestAppointment(other.id, { status: 'attended', startAt: '2026-01-11T16:00:00.000Z' });
    expect((await get(`/charges?patientId=${patient.id}`)).body.data.items).toHaveLength(2);
    expect((await get(`/charges?patientId=${patient.id}&from=2026-03-01&to=2026-03-31`)).body.data.items).toHaveLength(1);
    expect((await get('/charges?from=2026-01-01&to=2026-01-31')).body.data.items).toHaveLength(2);
  });

  it('paginates', async () => {
    const { get, patient } = await setup();
    for (let day = 10; day < 13; day += 1) await createTestAppointment(patient.id, { status: 'attended', startAt: `2026-01-${day}T16:00:00.000Z` });
    const res = await get('/charges?limit=2&page=2');
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.meta).toMatchObject({ total: 3, pages: 2, page: 2, limit: 2 });
  });

  it('answers 400 in plain language for bad filters', async () => {
    const { get } = await setup();
    expect((await get('/charges?status=x')).body.message).toBe('Revisa el filtro de estado del cobro.');
    expect((await get('/charges?from=2026-02-30')).body.message).toBe('Escribe una fecha válida.');
    expect((await get('/charges?patientId=nope')).body.message).toBe('Revisa los filtros de la búsqueda.');
  });
});
