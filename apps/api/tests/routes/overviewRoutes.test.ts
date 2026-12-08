import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { APP_TIMEZONE } from '../../src/config/tracking';
import { todayInZone } from '../../src/utils/calendarDay';
import { createTestUser } from '../helpers/authFixtures';
import { CALENDAR_ENCRYPTION_KEY, createTestAppointment } from '../helpers/calendarFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';
import { createTestPatient } from '../helpers/trackingFixtures';

useTestDatabase('overview_routes_test');

// The app must decrypt what the fixtures write.
const env = createTestEnv({ ENCRYPTION_KEY: CALENDAR_ENCRYPTION_KEY });
const URL = '/api/v1/overview';
const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });

describe('GET /overview', () => {
  it('requires a session', async () => {
    expect((await request(app).get(URL)).status).toBe(401);
  });

  it("answers today's appointments, the pending charges and the plans to renew", async () => {
    const cookie = await accessCookie(env, await createTestUser());
    const patient = await createTestPatient();
    const today = todayInZone(new Date(), APP_TIMEZONE);
    await createTestAppointment(patient.id, { startAt: `${today}T18:00:00.000Z`, title: 'Hoy', status: 'attended', feeCents: 50000 });
    await createTestPlan(patient.id, { title: 'Vencido', startDate: '2026-01-01', endDate: '2026-01-31' });

    const res = await request(app).get(URL).set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.status).toBe('success');
    expect(res.body.message).toBe('Inicio cargado.');
    expect(res.body.data).toMatchObject({
      date: today,
      appointments: [{ title: 'Hoy' }],
      tasks: [],
      pendingCharges: { count: 1, totalCents: 50000 },
      plansToRenew: [{ patientId: patient.id, title: 'Vencido', isExpired: true }],
    });
  });
});
