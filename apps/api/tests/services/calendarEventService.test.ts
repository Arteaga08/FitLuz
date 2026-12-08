import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Patient } from '../../src/models/Patient';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import {
  buildAppointmentInput,
  buildTaskInput,
  createCalendarServicesForTest,
  createTestAppointment,
  createTestLabel,
} from '../helpers/calendarFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('calendar_event_service_test');

const NOW = new Date('2026-12-05T12:00:00Z');
const setup = (options: { defaultFeeCents?: number } = {}) => createCalendarServicesForTest({ now: () => NOW, ...options });

// A patient and an active label, and the input pointing to them.
const appointmentFor = async (overrides: Record<string, unknown> = {}) => {
  const patient = await createTestPatient();
  const label = await createTestLabel();
  return { patient, label, input: buildAppointmentInput({ patientId: patient.id, labelId: label.id, ...overrides }) as never };
};

describe('calendarEventService.create — appointments', () => {
  it('is born pending_confirmation / pending with the default fee from Settings', async () => {
    const { calendarEventService } = setup({ defaultFeeCents: 80000 });
    const { patient, label, input } = await appointmentFor();
    const event = await calendarEventService.create(input, TEST_ACTOR);
    expect(event).toMatchObject({
      kind: 'appointment',
      patientId: patient.id,
      labelId: label.id,
      title: 'Consulta de seguimiento',
      status: 'pending_confirmation',
      paymentStatus: 'pending',
      paidAt: null,
      feeCents: 80000,
      allDay: false,
      date: '2026-12-10',
      startAt: '2026-12-10T16:00:00.000Z',
      endAt: '2026-12-10T17:00:00.000Z',
      reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
    });
  });

  it('keeps an explicit fee, 0 included', async () => {
    const { calendarEventService } = setup({ defaultFeeCents: 80000 });
    const first = await appointmentFor({ feeCents: 50000 });
    expect((await calendarEventService.create(first.input, TEST_ACTOR)).feeCents).toBe(50000);
    const free = await appointmentFor({ feeCents: 0 });
    expect((await calendarEventService.create(free.input, TEST_ACTOR)).feeCents).toBe(0);
  });

  it('rejects a missing end, a 4-minute and a 9-hour appointment', async () => {
    const { calendarEventService } = setup();
    for (const times of [
      { endAt: undefined },
      { endAt: '2026-12-10T10:04:00-06:00' },
      { endAt: '2026-12-10T19:00:00-06:00' },
      { endAt: '2026-12-10T09:00:00-06:00' },
    ]) {
      const { input } = await appointmentFor(times);
      await expect(calendarEventService.create(input, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    }
    expect(await CalendarEvent.countDocuments()).toBe(0);
  });

  it('accepts exactly 5 minutes and exactly 8 hours', async () => {
    const { calendarEventService } = setup();
    for (const endAt of ['2026-12-10T10:05:00-06:00', '2026-12-10T18:00:00-06:00']) {
      const { input } = await appointmentFor({ endAt });
      await expect(calendarEventService.create(input, TEST_ACTOR)).resolves.toMatchObject({ kind: 'appointment' });
    }
  });

  it('rejects a start before 2000 or more than 2 years ahead', async () => {
    const { calendarEventService } = setup();
    for (const startAt of ['1999-12-31T10:00:00-06:00', '2028-12-06T10:00:00-06:00']) {
      const { input } = await appointmentFor({ startAt, endAt: startAt.replace('10:00', '11:00') });
      await expect(calendarEventService.create(input, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  it('answers 404 and creates nothing for a patient that does not exist', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const input = buildAppointmentInput({ labelId: label.id }) as never;
    await expect(calendarEventService.create(input, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(await CalendarEvent.countDocuments()).toBe(0);
  });

  it('removes the event and answers 404 when the patient is deleted during the insert', async () => {
    const { calendarEventService } = setup();
    const { patient, input } = await appointmentFor();
    const original = CalendarEvent.create.bind(CalendarEvent);
    // Deletes the patient right after the event is inserted, like a concurrent delete would.
    (CalendarEvent as unknown as { create: unknown }).create = async (...args: unknown[]) => {
      const doc = await (original as (...a: unknown[]) => Promise<unknown>)(...args);
      await Patient.deleteOne({ _id: patient._id });
      return doc;
    };
    try {
      await expect(calendarEventService.create(input, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    } finally {
      (CalendarEvent as unknown as { create: unknown }).create = original;
    }
    expect(await CalendarEvent.countDocuments()).toBe(0);
  });

  it('rejects a missing label and an archived label', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    await expect(
      calendarEventService.create(buildAppointmentInput({ patientId: patient.id }) as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Esa etiqueta ya no existe.' });
    const archived = await createTestLabel({ active: false });
    await expect(
      calendarEventService.create(buildAppointmentInput({ patientId: patient.id, labelId: archived.id }) as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Esa etiqueta está archivada.' });
  });

  it('stores content as v1: and never the title or the notes in clear', async () => {
    const { calendarEventService } = setup();
    const { input } = await appointmentFor({ title: 'Diabetes tipo 2', notes: 'Alergia a la penicilina' });
    const event = await calendarEventService.create(input, TEST_ACTOR);
    const raw = await CalendarEvent.findById(event.id).lean();
    expect(raw?.content.startsWith('v1:')).toBe(true);
    expect(JSON.stringify(raw)).not.toContain('Diabetes');
    expect(JSON.stringify(raw)).not.toContain('penicilina');
  });

  it('defaults the title and the notes to empty text', async () => {
    const { calendarEventService } = setup();
    const { input } = await appointmentFor({ title: undefined, notes: undefined });
    expect(await calendarEventService.create(input, TEST_ACTOR)).toMatchObject({ title: '', notes: '' });
  });
});

describe('calendarEventService.create — tasks', () => {
  it('an all-day task stores midnight of Mexico City and allDay, with no end', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-05' }) as never, TEST_ACTOR);
    expect(task).toMatchObject({
      kind: 'task',
      patientId: null,
      status: 'open',
      allDay: true,
      startAt: '2026-12-05T06:00:00.000Z',
      endAt: null,
      date: '2026-12-05',
      feeCents: null,
      paymentStatus: null,
      paidAt: null,
    });
  });

  it('a task with a time keeps the instant, has no end and is not all-day', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const input = buildTaskInput({ labelId: label.id, date: undefined, startAt: '2026-12-10T09:30:00-06:00' }) as never;
    expect(await calendarEventService.create(input, TEST_ACTOR)).toMatchObject({
      allDay: false,
      startAt: '2026-12-10T15:30:00.000Z',
      endAt: null,
      date: '2026-12-10',
    });
  });

  it('requires a title and a valid day or time', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    for (const overrides of [{ title: '' }, { date: '2026-02-30' }, { date: undefined }, { startAt: '2026-12-10T09:30:00-06:00' }]) {
      await expect(
        calendarEventService.create(buildTaskInput({ labelId: label.id, ...overrides }) as never, TEST_ACTOR),
      ).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  it('can be linked to a patient, which must exist', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const patient = await createTestPatient();
    const linked = await calendarEventService.create(buildTaskInput({ labelId: label.id, patientId: patient.id }) as never, TEST_ACTOR);
    expect(linked.patientId).toBe(patient.id);
    await expect(
      calendarEventService.create(buildTaskInput({ labelId: label.id, patientId: new Types.ObjectId().toString() }) as never, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('calendarEventService.get and remove', () => {
  it('reads an event decrypted, and answers 404 for a malformed or unknown id', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { title: 'Hola', notes: 'Nota' });
    expect(await calendarEventService.get(appointment.id)).toMatchObject({ id: appointment.id, title: 'Hola', notes: 'Nota' });
    await expect(calendarEventService.get('nope')).rejects.toMatchObject({ statusCode: 404 });
    await expect(calendarEventService.get(new Types.ObjectId().toString())).rejects.toMatchObject({ statusCode: 404 });
  });

  it('deletes in any status and audits kind and patient only', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const attended = await createTestAppointment(patient.id, { status: 'attended', title: 'Secreto clínico' });
    await calendarEventService.remove(attended.id, TEST_ACTOR);
    expect(await CalendarEvent.countDocuments()).toBe(0);
    const entry = await AuditLog.findOne({ action: 'calendar_event.deleted' });
    expect(entry).toMatchObject({ module: 'calendar', targetId: attended.id, after: { kind: 'appointment', patientId: patient.id } });
    expect(JSON.stringify(entry)).not.toContain('Secreto');
    await expect(calendarEventService.remove(attended.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('calendarEventService.update', () => {
  it('edits title and notes in the encrypted blob and audits only the field names', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { title: 'Antes', notes: 'Notas' });
    const updated = await calendarEventService.update(appointment.id, { title: 'Después privado' }, TEST_ACTOR);
    expect(updated).toMatchObject({ title: 'Después privado', notes: 'Notas' });
    const entry = await AuditLog.findOne({ action: 'calendar_event.updated' });
    expect(entry).toMatchObject({ targetId: appointment.id, after: { fields: ['title'] } });
    expect(JSON.stringify(entry)).not.toContain('privado');
  });

  it('changes the fee of an unpaid appointment but answers 409 on a paid one', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const unpaid = await createTestAppointment(patient.id);
    expect((await calendarEventService.update(unpaid.id, { feeCents: 90000 }, TEST_ACTOR)).feeCents).toBe(90000);
    const paid = await createTestAppointment(patient.id, { paymentStatus: 'paid', paidAt: NOW });
    await expect(calendarEventService.update(paid.id, { feeCents: 1 }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Esta cita ya está pagada; márcala como pendiente para cambiar el monto.',
    });
  });

  it('still lets a paid appointment edit its text', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const paid = await createTestAppointment(patient.id, { paymentStatus: 'paid', paidAt: NOW });
    await expect(calendarEventService.update(paid.id, { notes: 'Nueva' }, TEST_ACTOR)).resolves.toMatchObject({ notes: 'Nueva' });
  });

  it('does not accept dates on an appointment (only reschedule changes them) nor a fee on a task', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id);
    await expect(
      calendarEventService.update(appointment.id, { startAt: '2026-12-11T10:00:00-06:00' }, TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(calendarEventService.update(appointment.id, { date: '2026-12-11' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    await expect(calendarEventService.update(task.id, { feeCents: 100 }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('moves a task to another day or hour', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    expect(await calendarEventService.update(task.id, { startAt: '2026-12-12T08:00:00-06:00' }, TEST_ACTOR)).toMatchObject({
      allDay: false,
      startAt: '2026-12-12T14:00:00.000Z',
    });
    expect(await calendarEventService.update(task.id, { date: '2026-12-13' }, TEST_ACTOR)).toMatchObject({
      allDay: true,
      startAt: '2026-12-13T06:00:00.000Z',
      endAt: null,
    });
  });

  const SENT = new Date('2026-12-05T10:00:00Z');
  const timedTask = async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const input = buildTaskInput({ labelId: label.id, date: undefined, startAt: '2026-12-10T10:00:00-06:00' }) as never;
    const task = await calendarEventService.create(input, TEST_ACTOR);
    await CalendarEvent.updateOne({ _id: task.id }, { 'reminder.taskStartSentAt': SENT });
    return { calendarEventService, task };
  };

  it('keeps the sent notices of a task when its time does not move', async () => {
    const { calendarEventService, task } = await timedTask();
    const label = await createTestLabel();
    const renamed = await calendarEventService.update(task.id, { title: 'Otro', labelId: label.id }, TEST_ACTOR);
    expect(renamed.reminders.taskStartSentAt).toBe(SENT.toISOString());
    const same = await calendarEventService.update(task.id, { startAt: '2026-12-10T16:00:00.000Z' }, TEST_ACTOR);
    expect(same.reminders.taskStartSentAt).toBe(SENT.toISOString());
  });

  it.each([{ startAt: '2026-12-10T12:00:00-06:00' }, { date: '2026-12-11' }])(
    'makes the notices pending again when a task moves (%o)',
    async (change) => {
      const { calendarEventService, task } = await timedTask();
      const moved = await calendarEventService.update(task.id, change, TEST_ACTOR);
      expect(moved.reminders).toEqual({ dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null });
    },
  );

  it('clears a notice claimed while the move was being saved', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const input = buildTaskInput({ labelId: label.id, date: undefined, startAt: '2026-12-10T10:00:00-06:00' }) as never;
    const task = await calendarEventService.create(input, TEST_ACTOR);
    const save = CalendarEvent.prototype.save;
    const spy = vi.spyOn(CalendarEvent.prototype, 'save').mockImplementationOnce(async function (this: InstanceType<typeof CalendarEvent>) {
      await CalendarEvent.updateOne({ _id: task.id }, { 'reminder.taskStartSentAt': SENT });
      return save.call(this);
    });
    await calendarEventService.update(task.id, { startAt: '2026-12-10T12:00:00-06:00' }, TEST_ACTOR);
    spy.mockRestore();
    expect((await CalendarEvent.findById(task.id))?.reminder?.taskStartSentAt).toBeNull();
  });

  it('keeps the title of a task non-empty', async () => {
    const { calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    await expect(calendarEventService.update(task.id, { title: '' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('changes the label to an active one, rejects an archived one, but lets an archived label stay', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const archived = await createTestLabel({ active: false });
    const appointment = await createTestAppointment(patient.id, { labelId: archived.id.toString() });
    // Same (archived) label: not checked.
    await expect(calendarEventService.update(appointment.id, { labelId: archived.id, title: 'X' }, TEST_ACTOR)).resolves.toBeDefined();
    const other = await createTestLabel();
    expect((await calendarEventService.update(appointment.id, { labelId: other.id }, TEST_ACTOR)).labelId).toBe(other.id);
    await expect(calendarEventService.update(appointment.id, { labelId: archived.id }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Esa etiqueta está archivada.',
    });
  });

  it('keeps kind and patient immutable even if sent', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id);
    const updated = await calendarEventService.update(
      appointment.id,
      { kind: 'task', patientId: new Types.ObjectId().toString(), title: 'Y' } as never,
      TEST_ACTOR,
    );
    expect(updated).toMatchObject({ kind: 'appointment', patientId: patient.id });
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const { calendarEventService } = setup();
    await expect(calendarEventService.update('nope', { title: 'X' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('calendarEventService.listRange', () => {
  const at = async (patientId: string, startAt: string, overrides: Record<string, unknown> = {}) =>
    createTestAppointment(patientId, { startAt, ...overrides });

  it('includes the first and the last day in local time, and leaves the next day out', async () => {
    const { calendarEventService } = setup();
    const patient = await createTestPatient();
    // Mexico City is UTC-6: 2026-12-01 00:00 local = 06:00Z; 2026-12-07 00:00 local = 06:00Z.
    await at(patient.id, '2026-12-01T06:00:00.000Z', { title: 'primer minuto' });
    await at(patient.id, '2026-12-01T05:59:00.000Z', { title: 'día anterior' });
    await at(patient.id, '2026-12-07T05:30:00.000Z', { title: 'últimos 23:30' });
    await at(patient.id, '2026-12-07T06:10:00.000Z', { title: 'día siguiente 00:10' });
    const events = await calendarEventService.listRange({ from: '2026-12-01', to: '2026-12-06' });
    expect(events.map((e) => e.title)).toEqual(['primer minuto', 'últimos 23:30']);
  });

  it('orders by start and filters by kind and patient', async () => {
    const { calendarEventService } = createCalendarServicesForTest({ now: () => new Date('2026-12-01T12:00:00Z') });
    const [a, b] = [await createTestPatient(), await createTestPatient()];
    const label = await createTestLabel();
    await at(a.id, '2026-12-03T20:00:00.000Z', { title: 'tarde' });
    await at(a.id, '2026-12-03T15:00:00.000Z', { title: 'mañana' });
    await at(b.id, '2026-12-03T17:00:00.000Z', { title: 'otro' });
    await calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-03' }) as never, TEST_ACTOR);
    const all = await calendarEventService.listRange({ from: '2026-12-01', to: '2026-12-07' });
    expect(all.map((e) => e.title)).toEqual(['Llamar al laboratorio', 'mañana', 'otro', 'tarde']);
    expect((await calendarEventService.listRange({ from: '2026-12-01', to: '2026-12-07', kind: 'task' })).map((e) => e.kind)).toEqual(['task']);
    expect(
      (await calendarEventService.listRange({ from: '2026-12-01', to: '2026-12-07', patientId: a.id })).map((e) => e.title),
    ).toEqual(['mañana', 'tarde']);
  });

  it('accepts a 62-day span and rejects 63, a reversed range and bad days', async () => {
    const { calendarEventService } = setup();
    await expect(calendarEventService.listRange({ from: '2026-12-01', to: '2027-01-31' })).resolves.toEqual([]);
    for (const range of [
      { from: '2026-12-01', to: '2027-02-02' },
      { from: '2026-12-10', to: '2026-12-01' },
      { from: '2026-02-30', to: '2026-03-02' },
      { from: 'hola', to: '2026-03-02' },
    ]) {
      await expect(calendarEventService.listRange(range)).rejects.toMatchObject({ statusCode: 400 });
    }
  });
});

describe('calendarEventService.listForPatient', () => {
  it('lists appointments and tasks newest first, paginated, and 404s on an unknown patient', async () => {
    const { calendarEventService } = createCalendarServicesForTest({ now: () => new Date('2026-12-01T12:00:00Z') });
    const patient = await createTestPatient();
    const label = await createTestLabel();
    for (const day of ['01', '02', '03']) await createTestAppointment(patient.id, { startAt: `2026-12-${day}T16:00:00.000Z`, title: day });
    await calendarEventService.create(buildTaskInput({ labelId: label.id, patientId: patient.id, date: '2026-12-04', title: '04' }) as never, TEST_ACTOR);
    const page1 = await calendarEventService.listForPatient(patient.id, { page: '1', limit: '3' });
    expect(page1.items.map((e) => e.title)).toEqual(['04', '03', '02']);
    expect(page1.meta).toEqual({ total: 4, page: 1, limit: 3, pages: 2 });
    expect((await calendarEventService.listForPatient(patient.id, { page: '2', limit: '3' })).items.map((e) => e.title)).toEqual(['01']);
    await expect(calendarEventService.listForPatient(new Types.ObjectId().toString(), {})).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('calendarEventService.purgeForPatient', () => {
  it('deletes every event of the patient and nobody else’s, tasks without patient included', async () => {
    const { calendarEventService } = setup();
    const [gone, kept] = [await createTestPatient(), await createTestPatient()];
    const label = await createTestLabel();
    await createTestAppointment(gone.id);
    await createTestAppointment(kept.id);
    await calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    await calendarEventService.purgeForPatient(gone.id);
    expect(await CalendarEvent.countDocuments()).toBe(2);
    expect(await CalendarEvent.countDocuments({ patientId: gone.id })).toBe(0);
  });
});

describe('calendarEventService audit', () => {
  it('records created with kind and patient, never title or notes', async () => {
    const { calendarEventService } = setup();
    const { patient, input } = await appointmentFor({ title: 'Confidencial', notes: 'Muy privado', feeCents: 77700 });
    const event = await calendarEventService.create(input, TEST_ACTOR);
    const entry = await AuditLog.findOne({ action: 'calendar_event.created' });
    expect(entry).toMatchObject({ module: 'calendar', targetId: event.id, after: { kind: 'appointment', patientId: patient.id } });
    const text = JSON.stringify(entry);
    for (const secret of ['Confidencial', 'privado', '77700']) expect(text).not.toContain(secret);
  });
});
