import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { buildAppointmentInput, buildTaskInput, createTestAppointment, createTestLabel } from '../helpers/calendarFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

// Fixed "today" before every date used here, so none of them becomes a past day later.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-01T12:00:00Z') });

useTestDatabase('patient_event_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  return { call, patient };
};

describe('authentication and caching', () => {
  it.each([
    ['get', `/patients/${MISSING}/events`],
    ['get', `/patients/${MISSING}/balance`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`)).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { call, patient } = await setup();
    for (const res of [await call('get', `/patients/${patient.id}/events`), await call('get', `/patients/${patient.id}/balance`), await call('get', '/patients/nope/events')]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('GET /patients/:id/events', () => {
  it('lists the history newest first with pagination, never exposing content', async () => {
    const { call, patient } = await setup();
    // Created over HTTP: the app encrypts with its own key, which the model-level fixture does not share.
    const label = await createTestLabel();
    const book = (title: string, day: string) =>
      call('post', '/calendar-events', buildAppointmentInput({ patientId: patient.id, labelId: label.id, title, startAt: `${day}T16:00:00Z`, endAt: `${day}T17:00:00Z` }));
    await book('Vieja', '2026-01-10');
    await book('Nueva', '2026-03-10');
    await call('post', '/calendar-events', buildTaskInput({ labelId: label.id, patientId: patient.id, date: '2026-02-01', title: 'Media' }));
    const res = await call('get', `/patients/${patient.id}/events`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Historial cargado.');
    expect(res.body.data.map((event: { title: string }) => event.title)).toEqual(['Nueva', 'Media', 'Vieja']);
    expect(res.body.data[0]).not.toHaveProperty('content');
    const name = `${patient.firstName} ${patient.lastName}`;
    expect(res.body.data.map((event: { patientName: string }) => event.patientName)).toEqual([name, name, name]);
    expect(res.body.meta).toMatchObject({ total: 3, page: 1 });
    const page = await call('get', `/patients/${patient.id}/events?limit=2&page=2`);
    expect(page.body.data).toHaveLength(1);
    expect((await call('get', `/patients/${patient.id}/events?page=x`)).status).toBe(400);
  });

  it('does not mix in another patient', async () => {
    const { call, patient } = await setup();
    const other = await Patient.create(buildPatientInput({ email: 'otro@example.com', phone: '+525587654321' }));
    await createTestAppointment(other.id);
    expect((await call('get', `/patients/${patient.id}/events`)).body.data).toEqual([]);
  });

  it('answers 404 for malformed and missing patients', async () => {
    const { call } = await setup();
    expect((await call('get', '/patients/nope/events')).status).toBe(404);
    expect((await call('get', `/patients/${MISSING}/events`)).status).toBe(404);
  });
});

describe('GET /patients/:id/balance', () => {
  it('sums only attended, unpaid appointments with a fee', async () => {
    const { call, patient } = await setup();
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 80000 });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 50000 });
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 70000, paymentStatus: 'paid', paidAt: new Date() });
    await createTestAppointment(patient.id, { status: 'confirmed', feeCents: 90000 });
    await createTestAppointment(patient.id, { status: 'cancelled', feeCents: 90000 });
    const res = await call('get', `/patients/${patient.id}/balance`);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Saldo cargado.');
    expect(res.body.data).toEqual({ pendingCents: 130000, pendingCount: 2 });
  });

  it('is zero without appointments and 404 for malformed or missing patients', async () => {
    const { call, patient } = await setup();
    expect((await call('get', `/patients/${patient.id}/balance`)).body.data).toEqual({ pendingCents: 0, pendingCount: 0 });
    expect((await call('get', '/patients/nope/balance')).status).toBe(404);
    expect((await call('get', `/patients/${MISSING}/balance`)).status).toBe(404);
  });
});

describe('deleting the patient', () => {
  it('purges their events and leaves other patients and free tasks alone', async () => {
    const { call, patient } = await setup();
    const other = await Patient.create(buildPatientInput({ email: 'otro@example.com', phone: '+525587654321' }));
    const label = await createTestLabel();
    await createTestAppointment(patient.id);
    await createTestAppointment(other.id);
    await call('post', '/calendar-events', buildTaskInput({ labelId: label.id, patientId: patient.id }));
    await call('post', '/calendar-events', buildTaskInput({ labelId: label.id }));
    await call('patch', `/patients/${patient.id}/status`, { status: 'inactive' });
    expect((await call('delete', `/patients/${patient.id}`)).status).toBe(200);
    expect(await CalendarEvent.countDocuments({ patientId: patient.id })).toBe(0);
    expect(await CalendarEvent.countDocuments({ patientId: other.id })).toBe(1);
    expect(await CalendarEvent.countDocuments({ patientId: null })).toBe(1);
    expect(await AuditLog.countDocuments({ action: 'patient.deleted' })).toBe(1);
  });
});
