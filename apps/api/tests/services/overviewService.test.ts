import { describe, expect, it } from 'vitest';
import { createOverviewService } from '../../src/services/overviewService';
import { createCalendarServicesForTest, createTestAppointment } from '../helpers/calendarFixtures';
import { createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('overview_service_test');

// 23:30 on 7 December in Mexico City, already 8 December in UTC.
const NOW = () => new Date('2026-12-08T05:30:00Z');

const setup = () => {
  const { calendarEventService, chargeService } = createCalendarServicesForTest({ now: NOW });
  return createOverviewService({ events: calendarEventService, charges: chargeService, now: NOW });
};

const patient = (firstName: string, overrides: Record<string, unknown> = {}) =>
  createTestPatient({ firstName, lastName: 'Ruiz', email: `${firstName}@example.com`, ...overrides });

describe('overviewService.get', () => {
  it('is empty on an empty database', async () => {
    expect(await setup().get()).toEqual({
      date: '2026-12-07',
      appointments: [],
      tasks: [],
      pendingCharges: { items: [], count: 0, totalCents: 0 },
      plansToRenew: [],
    });
  });

  it("lists today's appointments of Mexico City, not the ones of the UTC day", async () => {
    const owner = await patient('Ana');
    await createTestAppointment(owner.id, { startAt: '2026-12-07T16:00:00.000Z', title: 'Hoy' });
    await createTestAppointment(owner.id, { startAt: '2026-12-08T16:00:00.000Z', title: 'Mañana' });
    const { appointments, tasks } = await setup().get();
    expect(appointments.map((event) => event.title)).toEqual(['Hoy']);
    expect(tasks).toEqual([]);
  });

  it('sums every pending charge but lists only the ten most recent', async () => {
    const owner = await patient('Ana');
    for (let day = 1; day <= 11; day += 1) {
      await createTestAppointment(owner.id, {
        startAt: `2026-11-${String(day).padStart(2, '0')}T16:00:00.000Z`,
        status: 'attended',
        feeCents: 1000,
      });
    }
    const { pendingCharges } = await setup().get();
    expect(pendingCharges.items).toHaveLength(10);
    expect(pendingCharges).toMatchObject({ count: 11, totalCents: 11000 });
  });

  it('asks to renew the last plan of each active patient when it ends within seven days or already ended', async () => {
    const expired = await patient('Vencida');
    await createTestPlan(expired.id, { title: 'Viejo', startDate: '2026-11-01', endDate: '2026-12-06', status: 'active' });
    const ending = await patient('Porvencer');
    await createTestPlan(ending.id, { title: 'Corto', startDate: '2026-12-01', endDate: '2026-12-14', status: 'archived' });
    const later = await patient('Holgada');
    await createTestPlan(later.id, { startDate: '2026-12-01', endDate: '2026-12-15' });
    const renewed = await patient('Renovada');
    await createTestPlan(renewed.id, { startDate: '2026-11-01', endDate: '2026-12-08', status: 'active' });
    await createTestPlan(renewed.id, { startDate: '2026-12-09', endDate: '2027-01-09', status: 'draft' });
    const inactive = await patient('Inactiva', { status: 'inactive' });
    await createTestPlan(inactive.id, { startDate: '2026-11-01', endDate: '2026-12-08' });

    const { plansToRenew } = await setup().get();

    expect(plansToRenew).toEqual([
      { planId: expect.any(String), patientId: expired.id, patientName: 'Vencida Ruiz', title: 'Viejo', endDate: '2026-12-06', isExpired: true },
      { planId: expect.any(String), patientId: ending.id, patientName: 'Porvencer Ruiz', title: 'Corto', endDate: '2026-12-14', isExpired: false },
    ]);
  });
});
