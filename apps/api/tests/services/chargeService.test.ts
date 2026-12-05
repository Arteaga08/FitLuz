import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { buildTaskInput, createCalendarServicesForTest, createTestAppointment, createTestLabel } from '../helpers/calendarFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('charge_service_test');

type Overrides = Parameters<typeof createTestAppointment>[1];
const setup = () => createCalendarServicesForTest();

// One appointment per case, each with a title that must never come back.
const seedCases = async (patientId: string) => {
  const make = (name: string, overrides: Overrides) => createTestAppointment(patientId, { title: `secreto ${name}`, ...overrides });
  return {
    attendedUnpaid: await make('a', { status: 'attended', feeCents: 80000, startAt: '2026-12-01T16:00:00.000Z' }),
    attendedUnpaid2: await make('b', { status: 'attended', feeCents: 50000, startAt: '2026-12-03T16:00:00.000Z' }),
    confirmedUnpaid: await make('c', { status: 'confirmed', feeCents: 70000, startAt: '2026-12-04T16:00:00.000Z' }),
    cancelledFee: await make('d', { status: 'cancelled', feeCents: 70000, startAt: '2026-12-05T16:00:00.000Z' }),
    noShowFee: await make('e', { status: 'no_show', feeCents: 70000, startAt: '2026-12-06T16:00:00.000Z' }),
    attendedFree: await make('f', { status: 'attended', feeCents: 0, startAt: '2026-12-07T16:00:00.000Z' }),
    attendedPaid: await make('g', { status: 'attended', feeCents: 60000, paymentStatus: 'paid', paidAt: new Date('2026-12-02T10:00:00Z'), startAt: '2026-12-02T16:00:00.000Z' }),
    advancePaid: await make('h', { status: 'confirmed', feeCents: 90000, paymentStatus: 'paid', paidAt: new Date('2026-12-08T10:00:00Z'), startAt: '2026-12-09T16:00:00.000Z' }),
  };
};

describe('chargeService.list', () => {
  it('pending only has attended, unpaid appointments with a fee above 0', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient();
    const cases = await seedCases(patient.id);
    const label = await createTestLabel();
    await setup().calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    const result = await chargeService.list({ status: 'pending' });
    expect(result.items.map((row) => row.eventId)).toEqual([cases.attendedUnpaid2.id, cases.attendedUnpaid.id]);
    expect(result.pendingCents).toBe(130000);
    expect(result.meta).toEqual({ total: 2, page: 1, limit: 20, pages: 1 });
  });

  it('paid has every paid appointment whatever its status, advance payments included', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient();
    const cases = await seedCases(patient.id);
    const result = await chargeService.list({ status: 'paid' });
    expect(result.items.map((row) => row.eventId)).toEqual([cases.advancePaid.id, cases.attendedPaid.id]);
    expect(result.items[0]).toMatchObject({ status: 'confirmed', paymentStatus: 'paid', feeCents: 90000, paidAt: '2026-12-08T10:00:00.000Z' });
    expect(result.pendingCents).toBe(0);
  });

  it('without status brings both, newest first, and sums only what is pending', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient();
    const cases = await seedCases(patient.id);
    const result = await chargeService.list({});
    expect(result.items.map((row) => row.eventId)).toEqual([
      cases.advancePaid.id,
      cases.attendedUnpaid2.id,
      cases.attendedPaid.id,
      cases.attendedUnpaid.id,
    ]);
    expect(result.pendingCents).toBe(130000);
  });

  it('filters by patient and by day range in Mexico City time, and the sum follows the filter', async () => {
    const { chargeService } = setup();
    const [a, b] = [await createTestPatient(), await createTestPatient()];
    await createTestAppointment(a.id, { status: 'attended', feeCents: 10000, startAt: '2026-12-01T16:00:00.000Z' });
    await createTestAppointment(a.id, { status: 'attended', feeCents: 20000, startAt: '2026-12-10T16:00:00.000Z' });
    await createTestAppointment(b.id, { status: 'attended', feeCents: 40000, startAt: '2026-12-10T17:00:00.000Z' });
    const byPatient = await chargeService.list({ status: 'pending', patientId: a.id });
    expect(byPatient.items).toHaveLength(2);
    expect(byPatient.pendingCents).toBe(30000);
    const byRange = await chargeService.list({ status: 'pending', from: '2026-12-10', to: '2026-12-10' });
    expect(byRange.items).toHaveLength(2);
    expect(byRange.pendingCents).toBe(60000);
    // 05:59Z is still the previous day in Mexico City.
    await createTestAppointment(a.id, { status: 'attended', feeCents: 1000, startAt: '2026-12-10T05:59:00.000Z' });
    expect((await chargeService.list({ status: 'pending', from: '2026-12-10', to: '2026-12-10' })).items).toHaveLength(2);
  });

  it('puts the patient name on each row and never the title', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient({ firstName: 'Lucía', lastName: 'Gómez' });
    await seedCases(patient.id);
    const result = await chargeService.list({});
    for (const row of result.items) expect(row).toMatchObject({ patientId: patient.id, patientName: 'Lucía Gómez' });
    expect(JSON.stringify(result)).not.toContain('secreto');
    expect(Object.keys(result.items[0]!).sort()).toEqual(
      ['eventId', 'feeCents', 'paidAt', 'patientId', 'patientName', 'paymentStatus', 'startAt', 'status'],
    );
  });

  it('paginates', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient();
    await seedCases(patient.id);
    const page2 = await chargeService.list({ page: '2', limit: '3' });
    expect(page2.items).toHaveLength(1);
    expect(page2.meta).toEqual({ total: 4, page: 2, limit: 3, pages: 2 });
    expect(page2.pendingCents).toBe(130000);
  });

  it('does not decrypt anything', async () => {
    const services = setup();
    const spy = vi.spyOn(services.codec, 'decrypt');
    const patient = await createTestPatient();
    await seedCases(patient.id);
    await services.chargeService.list({});
    await services.chargeService.balanceForPatient(patient.id);
    expect(spy).not.toHaveBeenCalled();
  });

  it('answers 400 for a bad status or bad days', async () => {
    const { chargeService } = setup();
    for (const query of [{ status: 'otro' }, { from: '2026-02-30' }, { to: 'hola' }]) {
      await expect(chargeService.list(query)).rejects.toMatchObject({ statusCode: 400 });
    }
  });
});

describe('chargeService.balanceForPatient', () => {
  it('sums the attended unpaid appointments of that patient only', async () => {
    const { chargeService } = setup();
    const [patient, other] = [await createTestPatient(), await createTestPatient()];
    await seedCases(patient.id);
    await createTestAppointment(other.id, { status: 'attended', feeCents: 99900 });
    expect(await chargeService.balanceForPatient(patient.id)).toEqual({ pendingCents: 130000, pendingCount: 2 });
  });

  it('is 0 / 0 without appointments, and 404 for a patient that does not exist', async () => {
    const { chargeService } = setup();
    const patient = await createTestPatient();
    expect(await chargeService.balanceForPatient(patient.id)).toEqual({ pendingCents: 0, pendingCount: 0 });
    await expect(chargeService.balanceForPatient(new Types.ObjectId().toString())).rejects.toMatchObject({ statusCode: 404 });
    await expect(chargeService.balanceForPatient('nope')).rejects.toMatchObject({ statusCode: 404 });
    expect(await CalendarEvent.countDocuments()).toBe(0);
  });
});
