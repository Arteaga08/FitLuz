import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { createAppointmentLifecycle } from '../../src/services/appointmentLifecycle';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildTaskInput, createCalendarServicesForTest, createTestAppointment, createTestLabel } from '../helpers/calendarFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('appointment_lifecycle_test');

// "Now" is after the default start of createTestAppointment (2026-12-10T16:00Z) unless a test says otherwise.
const NOW = new Date('2026-12-12T12:00:00Z');
const setup = () => createCalendarServicesForTest({ now: () => NOW });
type Status = 'pending_confirmation' | 'confirmed' | 'attended' | 'cancelled' | 'no_show';

describe('appointmentLifecycle.changeStatus', () => {
  const VALID: Array<[Status, Status]> = [
    ['pending_confirmation', 'confirmed'],
    ['pending_confirmation', 'attended'],
    ['pending_confirmation', 'cancelled'],
    ['pending_confirmation', 'no_show'],
    ['confirmed', 'attended'],
    ['confirmed', 'cancelled'],
    ['confirmed', 'no_show'],
    ['attended', 'confirmed'],
    ['cancelled', 'confirmed'],
    ['no_show', 'confirmed'],
  ];

  it.each(VALID)('%s → %s persists and audits { from, to }', async (from, to) => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { status: from });
    const result = await appointmentLifecycle.changeStatus(appointment.id, to, TEST_ACTOR);
    expect(result.status).toBe(to);
    expect((await CalendarEvent.findById(appointment.id))?.status).toBe(to);
    expect(await AuditLog.findOne({ action: 'calendar_event.status_changed', targetId: appointment.id })).toMatchObject({
      module: 'calendar',
      after: { from, to },
    });
  });

  it('answers 409 and changes nothing for an invalid transition', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { status: 'confirmed' });
    await expect(appointmentLifecycle.changeStatus(appointment.id, 'pending_confirmation', TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'No se puede pasar de «Confirmada» a «Por confirmar».',
    });
    await expect(appointmentLifecycle.changeStatus(appointment.id, 'confirmed', TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'La cita ya está en ese estado.',
    });
    expect((await CalendarEvent.findById(appointment.id))?.status).toBe('confirmed');
    expect(await AuditLog.countDocuments({ action: 'calendar_event.status_changed' })).toBe(0);
  });

  it('refuses attended and no_show for an appointment that has not started', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const future = await createTestAppointment(patient.id, { startAt: '2026-12-20T16:00:00.000Z' });
    for (const status of ['attended', 'no_show'] as const) {
      await expect(appointmentLifecycle.changeStatus(future.id, status, TEST_ACTOR)).rejects.toMatchObject({
        statusCode: 409,
        message: 'Esta cita todavía no empieza.',
      });
    }
    await expect(appointmentLifecycle.changeStatus(future.id, 'confirmed', TEST_ACTOR)).resolves.toMatchObject({ status: 'confirmed' });
  });

  it('answers 409 "La cita cambió…" when the status moved between the read and the write', async () => {
    const services = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { status: 'pending_confirmation' });
    // Another request cancels it right after this one has read it.
    const events = {
      ...services.calendarEventService,
      findEvent: async (id: string) => {
        const doc = await services.calendarEventService.findEvent(id);
        await CalendarEvent.updateOne({ _id: id }, { status: 'cancelled' });
        return doc;
      },
    };
    const lifecycle = createAppointmentLifecycle({ events, now: services.now });
    await expect(lifecycle.changeStatus(appointment.id, 'confirmed', TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'La cita cambió mientras la editabas; recarga e intenta de nuevo.',
    });
    expect((await CalendarEvent.findById(appointment.id))?.status).toBe('cancelled');
  });

  it('corrects attended → confirmed even when the appointment is paid, keeping the payment', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const paid = await createTestAppointment(patient.id, { status: 'attended', paymentStatus: 'paid', paidAt: NOW });
    const result = await appointmentLifecycle.changeStatus(paid.id, 'confirmed', TEST_ACTOR);
    expect(result).toMatchObject({ status: 'confirmed', paymentStatus: 'paid', paidAt: NOW.toISOString() });
  });

  it('toggles a task open → done → open, and answers 409 for the same status', async () => {
    const { appointmentLifecycle, calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-20' }) as never, TEST_ACTOR);
    expect((await appointmentLifecycle.changeStatus(task.id, 'done', TEST_ACTOR)).status).toBe('done');
    expect((await appointmentLifecycle.changeStatus(task.id, 'open', TEST_ACTOR)).status).toBe('open');
    await expect(appointmentLifecycle.changeStatus(task.id, 'open', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 400 for a status that does not belong to the kind of event', async () => {
    const { appointmentLifecycle, calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-20' }) as never, TEST_ACTOR);
    await expect(appointmentLifecycle.changeStatus(task.id, 'attended', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id);
    await expect(appointmentLifecycle.changeStatus(appointment.id, 'done', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('answers 404 for a malformed or unknown id', async () => {
    const { appointmentLifecycle } = setup();
    await expect(appointmentLifecycle.changeStatus('nope', 'confirmed', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('appointmentLifecycle.reschedule', () => {
  const NEW_TIMES = { startAt: '2026-12-18T10:00:00-06:00', endAt: '2026-12-18T11:00:00-06:00' };

  it.each<Status>(['cancelled', 'no_show', 'confirmed', 'pending_confirmation'])(
    'from %s leaves it pending_confirmation with the new dates, no reminder and the same payment',
    async (from) => {
      const { appointmentLifecycle } = setup();
      const patient = await createTestPatient();
      const appointment = await createTestAppointment(patient.id, { status: from, paymentStatus: 'paid', paidAt: NOW });
      const sent = new Date('2026-12-09T10:00:00Z');
      await CalendarEvent.updateOne(
        { _id: appointment.id },
        { reminder: { dayBeforeSentAt: sent, twoHoursSentAt: sent, leadSentAt: sent, taskStartSentAt: sent } },
      );
      const result = await appointmentLifecycle.reschedule(appointment.id, NEW_TIMES, TEST_ACTOR);
      expect(result).toMatchObject({
        status: 'pending_confirmation',
        startAt: '2026-12-18T16:00:00.000Z',
        endAt: '2026-12-18T17:00:00.000Z',
        reminders: { dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null },
        paymentStatus: 'paid',
        feeCents: 80000,
      });
      expect((await CalendarEvent.findById(appointment.id).lean())?.reminder).toEqual({ dayBeforeSentAt: null, twoHoursSentAt: null, leadSentAt: null, taskStartSentAt: null });
      expect(await AuditLog.findOne({ action: 'calendar_event.rescheduled' })).toMatchObject({
        targetId: appointment.id,
        after: { patientId: patient.id },
      });
    },
  );

  it('answers 409 for an attended appointment and changes nothing', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const attended = await createTestAppointment(patient.id, { status: 'attended' });
    await expect(appointmentLifecycle.reschedule(attended.id, NEW_TIMES, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Una cita atendida no se puede reagendar.',
    });
    expect((await CalendarEvent.findById(attended.id))?.startAt.toISOString()).toBe('2026-12-10T16:00:00.000Z');
  });

  it('answers 400 for an invalid duration and changes nothing', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { status: 'cancelled' });
    for (const endAt of ['2026-12-18T10:02:00-06:00', '2026-12-18T20:00:00-06:00']) {
      await expect(appointmentLifecycle.reschedule(appointment.id, { startAt: NEW_TIMES.startAt, endAt }, TEST_ACTOR)).rejects.toMatchObject({
        statusCode: 400,
      });
    }
    expect((await CalendarEvent.findById(appointment.id))?.status).toBe('cancelled');
  });

  it('answers 400 for a task and 409 when the status changed during the write', async () => {
    const services = setup();
    const label = await createTestLabel();
    const task = await services.calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-20' }) as never, TEST_ACTOR);
    await expect(services.appointmentLifecycle.reschedule(task.id, NEW_TIMES, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 400 });

    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id, { status: 'confirmed' });
    const events = {
      ...services.calendarEventService,
      findEvent: async (id: string) => {
        const doc = await services.calendarEventService.findEvent(id);
        await CalendarEvent.updateOne({ _id: id }, { status: 'cancelled' });
        return doc;
      },
    };
    const lifecycle = createAppointmentLifecycle({ events, now: services.now });
    await expect(lifecycle.reschedule(appointment.id, NEW_TIMES, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'La cita cambió mientras la editabas; recarga e intenta de nuevo.',
    });
  });
});

describe('appointmentLifecycle.markPayment', () => {
  it('paid sets paidAt from the injected clock and pending clears it', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id);
    expect(await appointmentLifecycle.markPayment(appointment.id, 'paid', TEST_ACTOR)).toMatchObject({
      paymentStatus: 'paid',
      paidAt: NOW.toISOString(),
    });
    expect(await appointmentLifecycle.markPayment(appointment.id, 'pending', TEST_ACTOR)).toMatchObject({
      paymentStatus: 'pending',
      paidAt: null,
    });
    const entries = await AuditLog.find({ action: 'calendar_event.payment_marked' }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((e) => e.after)).toEqual([{ paymentStatus: 'paid' }, { paymentStatus: 'pending' }]);
    expect(JSON.stringify(entries)).not.toContain('80000');
  });

  it('can be paid before the visit (advance payment), whatever the status', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const future = await createTestAppointment(patient.id, { startAt: '2026-12-20T16:00:00.000Z', status: 'confirmed' });
    await expect(appointmentLifecycle.markPayment(future.id, 'paid', TEST_ACTOR)).resolves.toMatchObject({ paymentStatus: 'paid', status: 'confirmed' });
  });

  it('answers 409 for the same status', async () => {
    const { appointmentLifecycle } = setup();
    const patient = await createTestPatient();
    const appointment = await createTestAppointment(patient.id);
    await expect(appointmentLifecycle.markPayment(appointment.id, 'pending', TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 400 for a task', async () => {
    const { appointmentLifecycle, calendarEventService } = setup();
    const label = await createTestLabel();
    const task = await calendarEventService.create(buildTaskInput({ labelId: label.id, date: '2026-12-20' }) as never, TEST_ACTOR);
    await expect(appointmentLifecycle.markPayment(task.id, 'paid', TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      message: 'Las tareas no llevan cobro.',
    });
  });
});
