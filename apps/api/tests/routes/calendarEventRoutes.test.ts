import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { buildAppointmentInput, buildTaskInput, createTestLabel } from '../helpers/calendarFixtures';
import { accessCookie, buildPatientInput } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

// Fixed "today" before every date used here, so none of them becomes a past day later.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-01T12:00:00Z') });

useTestDatabase('calendar_event_routes_test');

const env = createTestEnv();
const BASE = '/api/v1';
const MISSING = '64b7f0c2a1b2c3d4e5f60718';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
const PAST = { startAt: new Date('2025-12-10T16:00:00.000Z'), endAt: new Date('2025-12-10T17:00:00.000Z') };

type Method = 'get' | 'post' | 'patch' | 'delete';

const setup = async () => {
  const cookie = await accessCookie(env, await createTestUser());
  const patient = await Patient.create(buildPatientInput());
  const label = await createTestLabel();
  const call = (method: Method, path: string, body?: Record<string, unknown>) =>
    request(app)[method](`${BASE}${path}`).set('Cookie', cookie).send(body ?? {});
  const inFuture = (days: number) => {
    const start = new Date(Date.now() + days * 86_400_000);
    return { startAt: start.toISOString(), endAt: new Date(start.getTime() + 3_600_000).toISOString() };
  };
  const appointment = (overrides: Record<string, unknown> = {}) =>
    call('post', '/calendar-events', buildAppointmentInput({ patientId: patient.id, labelId: label.id, ...overrides }));
  const task = (overrides: Record<string, unknown> = {}) => call('post', '/calendar-events', buildTaskInput({ labelId: label.id, ...overrides }));
  // A visit that already happened cannot be booked: it is booked ahead and then time passes.
  const pastAppointment = async (): Promise<string> => {
    const { id } = (await appointment()).body.data;
    await CalendarEvent.updateOne({ _id: id }, { $set: PAST });
    return id;
  };
  return { call, patient, label, appointment, task, inFuture, pastAppointment };
};

describe('authentication and caching', () => {
  it.each([
    ['get', '/calendar-events?from=2026-12-01&to=2026-12-31'],
    ['post', '/calendar-events'],
    ['get', `/calendar-events/${MISSING}`],
    ['patch', `/calendar-events/${MISSING}`],
    ['delete', `/calendar-events/${MISSING}`],
    ['post', `/calendar-events/${MISSING}/status`],
    ['post', `/calendar-events/${MISSING}/reschedule`],
    ['post', `/calendar-events/${MISSING}/payment`],
  ] as const)('%s %s requires a session', async (method, path) => {
    expect((await request(app)[method](`${BASE}${path}`).send({})).status).toBe(401);
  });

  it('sends no-store on success and on errors', async () => {
    const { call, appointment } = await setup();
    for (const res of [await appointment(), await call('get', '/calendar-events?from=2026-12-01&to=2026-12-31'), await call('post', '/calendar-events', {})]) {
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });
});

describe('POST /calendar-events', () => {
  it('creates an appointment as pending confirmation, never exposing content', async () => {
    const { appointment, patient, label } = await setup();
    const res = await appointment({ feeCents: 80000 });
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Cita creada.');
    expect(res.body.data).toMatchObject({
      kind: 'appointment',
      patientId: patient.id,
      labelId: label.id,
      status: 'pending_confirmation',
      paymentStatus: 'pending',
      feeCents: 80000,
      allDay: false,
      title: 'Consulta de seguimiento',
    });
    expect(res.body.data).not.toHaveProperty('content');
  });

  it('ignores status, paymentStatus, paidAt and reminder sent by the client', async () => {
    const { appointment } = await setup();
    const res = await appointment({ status: 'attended', paymentStatus: 'paid', paidAt: '2026-01-01T00:00:00Z', reminder: { leadSentAt: '2026-01-01T00:00:00Z' } });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'pending_confirmation', paymentStatus: 'pending', paidAt: null, reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null } });
  });

  it('creates an all-day task for a Mexico City day', async () => {
    const { task } = await setup();
    const res = await task();
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Tarea creada.');
    expect(res.body.data).toMatchObject({ kind: 'task', status: 'open', allDay: true, date: '2026-12-10', endAt: null, feeCents: null, paymentStatus: null });
    expect(res.body.data.startAt).toBe('2026-12-10T06:00:00.000Z');
  });

  it('answers 400 in plain language for a time without zone, a fee on a task and a missing patient', async () => {
    const { appointment, task } = await setup();
    expect((await appointment({ startAt: '2026-12-10T10:00:00' })).body.message).toBe('Indica la hora con zona horaria.');
    expect((await task({ feeCents: 100 })).body.message).toBe('Las tareas no llevan monto.');
    expect((await appointment({ patientId: undefined })).status).toBe(400);
  });

  it('answers 400 for a missing or archived label and 404 for a missing patient, creating nothing', async () => {
    const { appointment } = await setup();
    const archived = await createTestLabel({ active: false });
    expect((await appointment({ labelId: MISSING })).body.message).toBe('Esa etiqueta ya no existe.');
    expect((await appointment({ labelId: archived.id })).body.message).toBe('Esa etiqueta está archivada.');
    expect((await appointment({ patientId: MISSING })).status).toBe(404);
    expect(await CalendarEvent.countDocuments()).toBe(0);
  });
});

describe('GET /calendar-events (range)', () => {
  it('returns the events of the range in order and filters by kind', async () => {
    const { call, appointment, task } = await setup();
    await appointment({ startAt: '2026-12-12T16:00:00Z', endAt: '2026-12-12T17:00:00Z' });
    await appointment({ startAt: '2026-12-03T16:00:00Z', endAt: '2026-12-03T17:00:00Z' });
    await task({ date: '2026-12-31' });
    await task({ date: '2027-01-02' });
    const res = await call('get', '/calendar-events?from=2026-12-01&to=2026-12-31');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Agenda cargada.');
    expect(res.body.data.map((event: { startAt: string }) => event.startAt.slice(0, 10))).toEqual(['2026-12-03', '2026-12-12', '2026-12-31']);
    const tasks = await call('get', '/calendar-events?from=2026-12-01&to=2026-12-31&kind=task');
    expect(tasks.body.data).toHaveLength(1);
    expect(res.body.data[0]).not.toHaveProperty('content');
  });

  it('answers 400 for missing, impossible, reversed or too long ranges', async () => {
    const { call } = await setup();
    expect((await call('get', '/calendar-events')).status).toBe(400);
    expect((await call('get', '/calendar-events?from=2026-02-30&to=2026-03-01')).body.message).toBe('Escribe una fecha válida.');
    expect((await call('get', '/calendar-events?from=2026-12-31&to=2026-12-01')).status).toBe(400);
    expect((await call('get', '/calendar-events?from=2026-01-01&to=2026-06-01')).status).toBe(400);
  });
});

describe('patientName in every event', () => {
  it('names the patient on create, read, edit and range', async () => {
    const { call, patient, appointment } = await setup();
    const name = `${patient.firstName} ${patient.lastName}`;
    const created = await appointment({ startAt: '2026-12-10T16:00:00Z', endAt: '2026-12-10T17:00:00Z' });
    const { id } = created.body.data;
    expect(created.body.data.patientName).toBe(name);
    expect((await call('get', `/calendar-events/${id}`)).body.data.patientName).toBe(name);
    expect((await call('patch', `/calendar-events/${id}`, { title: 'Otro' })).body.data.patientName).toBe(name);
    expect((await call('get', '/calendar-events?from=2026-12-01&to=2026-12-31')).body.data[0].patientName).toBe(name);
  });

  it('names the patient after a status change, a reschedule and a payment', async () => {
    const { call, patient, appointment, inFuture } = await setup();
    const name = `${patient.firstName} ${patient.lastName}`;
    const { id } = (await appointment()).body.data;
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' })).body.data.patientName).toBe(name);
    expect((await call('post', `/calendar-events/${id}/reschedule`, inFuture(5))).body.data.patientName).toBe(name);
    expect((await call('post', `/calendar-events/${id}/payment`, { status: 'paid' })).body.data.patientName).toBe(name);
  });

  it('is null for a task without a patient, also next to events that have one', async () => {
    const { call, patient, appointment, task } = await setup();
    await appointment({ startAt: '2026-12-11T16:00:00Z', endAt: '2026-12-11T17:00:00Z' });
    expect((await task()).body.data.patientName).toBeNull();
    const res = await call('get', '/calendar-events?from=2026-12-01&to=2026-12-31');
    expect(res.body.data.map((event: { patientName: string | null }) => event.patientName)).toEqual([
      null,
      `${patient.firstName} ${patient.lastName}`,
    ]);
  });
});

describe('GET, PATCH and DELETE /calendar-events/:id', () => {
  it('reads, edits and deletes an event', async () => {
    const { call, appointment } = await setup();
    const { id } = (await appointment()).body.data;
    const got = await call('get', `/calendar-events/${id}`);
    expect(got.body.message).toBe('Evento cargado.');
    const edited = await call('patch', `/calendar-events/${id}`, { title: 'Nuevo título', notes: 'Nota', feeCents: 90000 });
    expect(edited.status).toBe(200);
    expect(edited.body.message).toBe('Evento guardado.');
    expect(edited.body.data).toMatchObject({ title: 'Nuevo título', notes: 'Nota', feeCents: 90000 });
    const removed = await call('delete', `/calendar-events/${id}`);
    expect(removed.body.message).toBe('Evento eliminado.');
    expect((await call('get', `/calendar-events/${id}`)).status).toBe(404);
  });

  it('answers 404 for malformed and missing ids on every verb', async () => {
    const { call } = await setup();
    for (const id of ['nope', MISSING]) {
      expect((await call('get', `/calendar-events/${id}`)).status).toBe(404);
      expect((await call('patch', `/calendar-events/${id}`, { title: 'X' })).status).toBe(404);
      expect((await call('delete', `/calendar-events/${id}`)).status).toBe(404);
    }
  });

  it('does not let a PATCH change kind, patient, status or the dates of an appointment', async () => {
    const { call, appointment } = await setup();
    const { id, startAt, patientId } = (await appointment()).body.data;
    const res = await call('patch', `/calendar-events/${id}`, { title: 'Ok', kind: 'task', patientId: MISSING, status: 'attended' });
    expect(res.body.data).toMatchObject({ kind: 'appointment', patientId, status: 'pending_confirmation' });
    expect((await call('patch', `/calendar-events/${id}`, { startAt: '2026-12-20T10:00:00Z' })).status).toBe(400);
    expect((await call('get', `/calendar-events/${id}`)).body.data.startAt).toBe(startAt);
    expect((await call('patch', `/calendar-events/${id}`, { kind: 'task' })).body.message).toBe('No hay cambios que guardar.');
  });

  it('moves a task to another day and refuses a fee on it', async () => {
    const { call, task } = await setup();
    const { id } = (await task()).body.data;
    expect((await call('patch', `/calendar-events/${id}`, { date: '2026-12-11' })).body.data.date).toBe('2026-12-11');
    expect((await call('patch', `/calendar-events/${id}`, { feeCents: 100 })).status).toBe(400);
  });

  it('answers 404 for a malformed or missing label in PATCH, 400 for an archived one', async () => {
    const { call, appointment } = await setup();
    const { id } = (await appointment()).body.data;
    const archived = await createTestLabel({ active: false });
    expect((await call('patch', `/calendar-events/${id}`, { labelId: 'nope' })).status).toBe(400);
    expect((await call('patch', `/calendar-events/${id}`, { labelId: MISSING })).status).toBe(400);
    expect((await call('patch', `/calendar-events/${id}`, { labelId: archived.id })).body.message).toBe('Esa etiqueta está archivada.');
  });
});

describe('POST /calendar-events/:id/status', () => {
  it('applies a valid transition and rejects an invalid one with 409', async () => {
    const { call, appointment } = await setup();
    const { id } = (await appointment()).body.data;
    const ok = await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' });
    expect(ok.status).toBe(200);
    expect(ok.body.message).toBe('Estado actualizado.');
    expect(ok.body.data.status).toBe('confirmed');
    const same = await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' });
    expect(same.status).toBe(409);
    expect(same.body.message).toBe('La cita ya está en ese estado.');
    const back = await call('post', `/calendar-events/${id}/status`, { status: 'pending_confirmation' });
    expect(back.status).toBe(409);
    expect(back.body.message).toContain('No se puede pasar de');
  });

  it('refuses attended and no_show for a future appointment', async () => {
    const { call, appointment, inFuture } = await setup();
    const { id } = (await appointment(inFuture(5))).body.data;
    const res = await call('post', `/calendar-events/${id}/status`, { status: 'attended' });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Esta cita todavía no empieza.');
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'no_show' })).status).toBe(409);
  });

  it('marks a past appointment as attended and corrects it back to confirmed', async () => {
    const { call, pastAppointment } = await setup();
    const id = await pastAppointment();
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'attended' })).body.data.status).toBe('attended');
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' })).body.data.status).toBe('confirmed');
  });

  it('toggles a task between open and done, and refuses an appointment state for it', async () => {
    const { call, task } = await setup();
    const { id } = (await task()).body.data;
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'done' })).body.data.status).toBe('done');
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'open' })).body.data.status).toBe('open');
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' })).status).toBe(400);
  });

  it('answers 400 for an unknown state and 404 for bad ids', async () => {
    const { call } = await setup();
    expect((await call('post', `/calendar-events/${MISSING}/status`, { status: 'nope' })).status).toBe(400);
    expect((await call('post', `/calendar-events/${MISSING}/status`, { status: 'confirmed' })).status).toBe(404);
    expect((await call('post', '/calendar-events/nope/status', { status: 'confirmed' })).status).toBe(404);
  });
});

describe('POST /calendar-events/:id/reschedule', () => {
  it('moves the same appointment and sends it back to pending confirmation', async () => {
    const { call, appointment, inFuture } = await setup();
    const { id } = (await appointment()).body.data;
    await call('post', `/calendar-events/${id}/status`, { status: 'confirmed' });
    const next = inFuture(8);
    const res = await call('post', `/calendar-events/${id}/reschedule`, next);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Cita reagendada.');
    expect(res.body.data).toMatchObject({ id, status: 'pending_confirmation', startAt: next.startAt, endAt: next.endAt });
  });

  it('refuses an attended appointment, a time without zone and a bad duration', async () => {
    const { call, appointment, inFuture, pastAppointment } = await setup();
    const id = await pastAppointment();
    await call('post', `/calendar-events/${id}/status`, { status: 'attended' });
    const refused = await call('post', `/calendar-events/${id}/reschedule`, inFuture(3));
    expect(refused.status).toBe(409);
    expect(refused.body.message).toBe('Una cita atendida no se puede reagendar.');
    const other = (await appointment()).body.data.id;
    expect((await call('post', `/calendar-events/${other}/reschedule`, { startAt: '2026-12-10T10:00', endAt: '2026-12-10T11:00:00Z' })).body.message).toBe('Indica la hora con zona horaria.');
    expect((await call('post', `/calendar-events/${other}/reschedule`, { startAt: '2026-12-10T10:00:00Z', endAt: '2026-12-10T10:02:00Z' })).status).toBe(400);
    expect((await call('post', `/calendar-events/${MISSING}/reschedule`, inFuture(3))).status).toBe(404);
  });
});

describe('POST /calendar-events/:id/payment', () => {
  it('marks paid and pending, rejecting the same state', async () => {
    const { call, appointment } = await setup();
    const { id } = (await appointment({ feeCents: 80000 })).body.data;
    const paid = await call('post', `/calendar-events/${id}/payment`, { status: 'paid' });
    expect(paid.status).toBe(200);
    expect(paid.body.message).toBe('Cobro actualizado.');
    expect(paid.body.data).toMatchObject({ paymentStatus: 'paid' });
    expect(paid.body.data.paidAt).toEqual(expect.any(String));
    expect((await call('post', `/calendar-events/${id}/payment`, { status: 'paid' })).status).toBe(409);
    expect((await call('patch', `/calendar-events/${id}`, { feeCents: 1 })).status).toBe(409);
    const pending = await call('post', `/calendar-events/${id}/payment`, { status: 'pending' });
    expect(pending.body.data).toMatchObject({ paymentStatus: 'pending', paidAt: null });
  });

  it('refuses a task and a bad state', async () => {
    const { call, task } = await setup();
    const { id } = (await task()).body.data;
    expect((await call('post', `/calendar-events/${id}/payment`, { status: 'paid' })).body.message).toBe('Las tareas no llevan cobro.');
    expect((await call('post', `/calendar-events/${id}/payment`, { status: 'maybe' })).status).toBe(400);
    expect((await call('post', `/calendar-events/${MISSING}/payment`, { status: 'paid' })).status).toBe(404);
  });
});

describe('privacy', () => {
  it('stores the title encrypted and keeps titles, notes and amounts out of the audit log', async () => {
    const { call, appointment } = await setup();
    const { id } = (await appointment({ title: 'Título reservado', notes: 'Nota reservada', feeCents: 123457 })).body.data;
    const stored = String((await CalendarEvent.findById(id).lean())?.content);
    expect(stored).toMatch(/^v1:/);
    expect(stored).not.toContain('reservado');
    await call('patch', `/calendar-events/${id}`, { title: 'Otro título reservado', feeCents: 123458 });
    await call('post', `/calendar-events/${id}/payment`, { status: 'paid' });
    await call('delete', `/calendar-events/${id}`);
    const audit = JSON.stringify(await AuditLog.find().lean());
    expect(audit).toContain('calendar_event.created');
    expect(audit).toContain('calendar_event.deleted');
    for (const secret of ['reservado', 'reservada', '123457', '123458']) expect(audit).not.toContain(secret);
  });
});

describe('GET /calendar-events/:id/whatsapp-link', () => {
  it('requires a session', async () => {
    expect((await request(app).get(`${BASE}/calendar-events/${MISSING}/whatsapp-link`)).status).toBe(401);
  });

  it('returns the wa.me link of an appointment', async () => {
    const { call, appointment } = await setup();
    const created = await appointment();
    const res = await call('get', `/calendar-events/${created.body.data.id}/whatsapp-link`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.url.startsWith('https://wa.me/525512345678?text=')).toBe(true);
    const log = await AuditLog.findOne({ action: 'calendar_event.whatsapp_link_generated' }).lean();
    expect(JSON.stringify(log)).not.toMatch(/525512345678|María/);
  });

  it('answers 404 for a malformed or unknown id and 409 for a task', async () => {
    const { call, task } = await setup();
    expect((await call('get', '/calendar-events/nope/whatsapp-link')).status).toBe(404);
    expect((await call('get', `/calendar-events/${MISSING}/whatsapp-link`)).status).toBe(404);
    const created = await task();
    expect((await call('get', `/calendar-events/${created.body.data.id}/whatsapp-link`)).status).toBe(409);
  });
});

describe('past days are blocked for scheduling', () => {
  const MESSAGE = 'No puedes agendar en una fecha que ya pasó.';
  const yesterday = { startAt: '2025-12-31T16:00:00.000Z', endAt: '2025-12-31T17:00:00.000Z' };
  // Today in Mexico City, a few hours before the fixed "now" (06:00 local).
  const earlierToday = { startAt: '2026-01-01T07:00:00.000Z', endAt: '2026-01-01T08:00:00.000Z' };

  it('refuses a new appointment or task on a past day, but takes earlier today', async () => {
    const { appointment, task } = await setup();
    for (const res of [await appointment(yesterday), await task({ date: '2025-12-31' })]) {
      expect(res.status).toBe(400);
      expect(res.body.message).toBe(MESSAGE);
    }
    expect((await appointment(earlierToday)).status).toBe(201);
    expect((await task({ date: '2026-01-01' })).status).toBe(201);
  });

  it('refuses to move an appointment or a task into a past day', async () => {
    const { call, appointment, task } = await setup();
    const { id } = (await appointment()).body.data;
    expect((await call('post', `/calendar-events/${id}/reschedule`, yesterday)).body.message).toBe(MESSAGE);
    const taskId = (await task()).body.data.id;
    expect((await call('patch', `/calendar-events/${taskId}`, { date: '2025-12-31' })).body.message).toBe(MESSAGE);
  });

  it('still lets her work on what already happened', async () => {
    const { call, task, pastAppointment, inFuture } = await setup();
    const id = await pastAppointment();
    expect((await call('post', `/calendar-events/${id}/payment`, { status: 'paid' })).status).toBe(200);
    expect((await call('post', `/calendar-events/${id}/status`, { status: 'no_show' })).status).toBe(200);
    expect((await call('post', `/calendar-events/${id}/reschedule`, inFuture(3))).status).toBe(200);
    // An overdue task keeps its date while she edits the rest.
    const taskId = (await task()).body.data.id;
    const overdue = new Date('2025-12-20T06:00:00.000Z');
    await CalendarEvent.updateOne({ _id: taskId }, { $set: { startAt: overdue } });
    expect((await call('patch', `/calendar-events/${taskId}`, { date: '2025-12-20', title: 'Otra' })).status).toBe(200);
  });
});
