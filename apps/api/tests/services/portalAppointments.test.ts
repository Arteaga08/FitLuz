import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { CalendarLabel } from '../../src/models/CalendarLabel';
import { findPortalAppointments } from '../../src/services/portalAppointments';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_appointments_test');

const NOW = new Date('2026-12-09T18:00:00.000Z');
const patientId = new Types.ObjectId().toString();

const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

const seed = async (days: number, status: string, overrides: Record<string, unknown> = {}) => {
  const label = await CalendarLabel.findOneAndUpdate(
    { nameKey: 'seguimiento' },
    { $setOnInsert: { name: 'Seguimiento', nameKey: 'seguimiento' } },
    { upsert: true, returnDocument: 'after' },
  );
  return CalendarEvent.create({
    kind: 'appointment',
    labelId: label!._id,
    patientId,
    content: 'v1:secreto',
    startAt: inDays(days),
    endAt: new Date(inDays(days).getTime() + 3_600_000),
    status,
    feeCents: 50000,
    paymentStatus: 'pending',
    ...overrides,
  });
};

const startOf = (days: number) => inDays(days).toISOString();

describe('findPortalAppointments', () => {
  it('is empty without appointments', async () => {
    expect(await findPortalAppointments(patientId, NOW)).toEqual({ nextAppointment: null, lastAppointment: null });
  });

  it('gives the first coming one that is not cancelled, with only what the screen shows', async () => {
    await seed(1, 'cancelled');
    await seed(30, 'confirmed');
    await seed(20, 'pending_confirmation');
    await seed(-1, 'confirmed');

    const { nextAppointment } = await findPortalAppointments(patientId, NOW);

    expect(nextAppointment).toEqual({
      startAt: startOf(20),
      endAt: new Date(inDays(20).getTime() + 3_600_000).toISOString(),
      allDay: false,
      labelName: 'Seguimiento',
      status: 'pending_confirmation',
    });
  });

  it('takes as last consultation the newest attended one only', async () => {
    await seed(-30, 'attended');
    await seed(-8, 'attended');
    await seed(-5, 'pending_confirmation');
    await seed(-4, 'confirmed');
    await seed(-3, 'no_show');
    await seed(-2, 'cancelled');

    const { nextAppointment, lastAppointment } = await findPortalAppointments(patientId, NOW);

    expect(nextAppointment).toBeNull();
    expect(lastAppointment).toMatchObject({ startAt: startOf(-8), status: 'attended' });
  });

  it('never counts a task or the appointment of another patient', async () => {
    await seed(2, 'open', { kind: 'task', feeCents: null, paymentStatus: null });
    await seed(-2, 'done', { kind: 'task', feeCents: null, paymentStatus: null });
    const other = new Types.ObjectId();
    await seed(3, 'confirmed', { patientId: other });
    await seed(-3, 'attended', { patientId: other });

    expect(await findPortalAppointments(patientId, NOW)).toEqual({ nextAppointment: null, lastAppointment: null });
  });
});
