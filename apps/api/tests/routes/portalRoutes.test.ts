import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Patient } from '../../src/models/Patient';
import { PatientAccess } from '../../src/models/PatientAccess';
import { Plan } from '../../src/models/Plan';
import { PortalSession } from '../../src/models/PortalSession';
import { createJwtService } from '../../src/services/jwtService';
import { createPlanCodec } from '../../src/services/planCodec';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { PIN, seedPortalPatient } from '../helpers/portalFixtures';
import { BASE, PORTAL, buildTestApp, cookiePair, enroll, invite, setCookies } from '../helpers/portalHttp';
import type { Context } from '../helpers/portalHttp';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('portal_routes_test');

const seedActivePlan = async (ctx: Context, patientId: string, title: string) => {
  const { Types } = await import('mongoose');
  const _id = new Types.ObjectId();
  const codec = createPlanCodec({ cipher: createFieldCipher(ctx.env.encryptionKey, 'clinical'), logger: { error: () => undefined } });
  const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
  const baseWeek = weekdays.map((weekday) => ({ weekday, title, exercises: [] }));
  const today = new Date(new Date().toISOString().slice(0, 10));
  await Plan.create({
    _id,
    patientId,
    title: 'Plan',
    startDate: today,
    endDate: new Date(today.getTime() + 6 * 86_400_000),
    status: 'active',
    content: codec.encrypt(_id.toString(), { routine: { baseWeek, overrides: [] }, diet: { days: [], notes: 'Dieta privada' } }),
  });
};

describe('owner side: /patients/:id/portal-access', () => {
  it('needs her session', async () => {
    const ctx = await buildTestApp();
    const patient = await seedPortalPatient();
    const url = `${BASE}/patients/${patient.id}/portal-access`;
    expect((await request(ctx.app).get(url)).status).toBe(401);
    expect((await request(ctx.app).post(`${url}/invitation`)).status).toBe(401);
    expect((await request(ctx.app).delete(url)).status).toBe(401);
  });

  it('invites, reports and revokes, never caching', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    const url = `${BASE}/patients/${patient.id}/portal-access`;
    const status = await request(ctx.app).get(url).set('Cookie', ctx.owner);
    expect(status.body.data).toMatchObject({ status: 'active', isExpired: false });
    expect(status.headers['cache-control']).toBe('no-store');
    expect((await request(ctx.app).delete(url).set('Cookie', ctx.owner)).status).toBe(200);
    expect((await request(ctx.app).get(`${PORTAL}/me`).set('Cookie', access)).status).toBe(403);
  });

  it('answers 404 for a deleted patient and the cascade erases access and sessions', async () => {
    const ctx = await buildTestApp();
    const { patient, access } = await enroll(ctx);
    await Patient.updateOne({ _id: patient._id }, { $set: { status: 'inactive' } });
    expect((await request(ctx.app).delete(`${BASE}/patients/${patient.id}`).set('Cookie', ctx.owner)).status).toBe(200);
    expect(await PatientAccess.countDocuments()).toBe(0);
    expect(await PortalSession.countDocuments()).toBe(0);
    expect((await request(ctx.app).get(`${BASE}/patients/${patient.id}/portal-access`).set('Cookie', ctx.owner)).status).toBe(404);
    expect((await request(ctx.app).get(`${PORTAL}/me`).set('Cookie', access)).status).toBe(403);
  });
});

describe('patient side: /portal', () => {
  it('sets only HttpOnly strict cookies scoped to the portal and keeps tokens out of the body', async () => {
    const ctx = await buildTestApp();
    const { res } = await enroll(ctx);
    const cookies = setCookies(res);
    expect(cookies).toHaveLength(3);
    for (const cookie of cookies) {
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/api/v1/portal');
    }
    expect(res.body.data).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('serves me and only the own routine', async () => {
    const ctx = await buildTestApp();
    const ana = await enroll(ctx, { firstName: 'Ana' });
    const eva = await enroll(ctx, { firstName: 'Eva', email: 'eva@example.com' });
    await seedActivePlan(ctx, ana.patient.id, 'Rutina de Ana');
    await seedActivePlan(ctx, eva.patient.id, 'Rutina de Eva');
    const me = await request(ctx.app).get(`${PORTAL}/me`).set('Cookie', ana.access);
    expect(me.body.data).toEqual({ firstName: 'Ana', accessExpiresAt: expect.any(String) });
    // An id sent by the client changes nothing: the patient comes from the session.
    const week = await request(ctx.app).get(`${PORTAL}/week?patientId=${eva.patient.id}`).set('Cookie', ana.access);
    expect(week.status).toBe(200);
    expect(JSON.stringify(week.body)).toContain('Rutina de Ana');
    expect(JSON.stringify(week.body)).not.toContain('Rutina de Eva');
    expect(JSON.stringify(week.body)).not.toContain('Dieta privada');
  });

  it('validates the week and the PIN', async () => {
    const ctx = await buildTestApp();
    const { access, device } = await enroll(ctx);
    expect((await request(ctx.app).get(`${PORTAL}/week?week=0`).set('Cookie', access)).status).toBe(400);
    expect((await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: 'abc' })).status).toBe(400);
    expect((await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: { $ne: null } })).status).toBe(400);
  });

  it('logs in with the recognized phone, refreshes and logs out', async () => {
    const ctx = await buildTestApp();
    const { device, refresh } = await enroll(ctx);
    expect((await request(ctx.app).post(`${PORTAL}/login`).send({ pin: PIN })).status).toBe(403);
    const login = await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: PIN });
    expect(login.status).toBe(200);
    const rotated = await request(ctx.app).post(`${PORTAL}/refresh`).set('Cookie', refresh);
    expect(rotated.status).toBe(200);
    const next = cookiePair(rotated, 'portal_refresh');
    const out = await request(ctx.app).post(`${PORTAL}/logout`).set('Cookie', next);
    expect(out.status).toBe(200);
    expect(setCookies(out).some((cookie) => cookie.startsWith('portal_device='))).toBe(false);
    expect((await request(ctx.app).post(`${PORTAL}/refresh`).set('Cookie', next)).status).toBe(401);
    expect((await request(ctx.app).post(`${PORTAL}/refresh`)).status).toBe(401);
  });

  it('locks the access after 5 wrong PINs', async () => {
    const ctx = await buildTestApp();
    const { device } = await enroll(ctx);
    const attempt = (pin: string) => request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin });
    for (let index = 0; index < 4; index += 1) expect((await attempt('999111')).status).toBe(401);
    expect((await attempt('999111')).status).toBe(423);
    expect((await attempt(PIN)).status).toBe(423);
  });

  it('limits failed attempts by IP', async () => {
    const ctx = await buildTestApp({ RATE_LIMIT_ENABLED: 'true' });
    const attempt = () => request(ctx.app).post(`${PORTAL}/invitations/${'a'.repeat(64)}/accept`).send({ pin: PIN });
    for (let index = 0; index < 5; index += 1) expect((await attempt()).status).toBe(404);
    expect((await attempt()).status).toBe(429);
  });

  it('tells the link page only which step to show', async () => {
    const ctx = await buildTestApp();
    const patient = await seedPortalPatient();
    const token = await invite(ctx, patient.id);
    const url = `${PORTAL}/invitations/${token}`;
    const before = await request(ctx.app).get(url);
    expect(before.body.data).toEqual({ step: 'create' });
    expect(before.headers['cache-control']).toBe('no-store');
    await request(ctx.app).post(`${url}/accept`).send({ pin: PIN });
    expect((await request(ctx.app).get(url)).body.data).toEqual({ step: 'pin' });
  });

  it('enters from a second browser with the link and the PIN, keeping the first one in', async () => {
    const ctx = await buildTestApp();
    const patient = await seedPortalPatient();
    const token = await invite(ctx, patient.id);
    const url = `${PORTAL}/invitations/${token}`;
    const first = cookiePair(await request(ctx.app).post(`${url}/accept`).send({ pin: PIN }), 'portal_device');
    expect((await request(ctx.app).post(`${url}/login`).send({ pin: 'abc' })).status).toBe(400);
    const res = await request(ctx.app).post(`${url}/login`).send({ pin: PIN });
    expect(res.status).toBe(200);
    expect(res.body.data).toBeUndefined();
    expect(setCookies(res)).toHaveLength(3);
    for (const cookie of setCookies(res)) expect(cookie).toContain('HttpOnly');
    for (const device of [first, cookiePair(res, 'portal_device')]) {
      expect((await request(ctx.app).post(`${PORTAL}/login`).set('Cookie', device).send({ pin: PIN })).status).toBe(200);
    }
  });

  it('names the reason of a refused PIN login, but not of a foreign origin', async () => {
    const ctx = await buildTestApp();
    const unknown = await request(ctx.app).post(`${PORTAL}/login`).send({ pin: PIN });
    expect(unknown.body.code).toBe('portal_device_unknown');
    const foreign = await request(ctx.app).post(`${PORTAL}/login`).set('Origin', 'https://evil.example').send({ pin: PIN });
    expect(foreign.status).toBe(403);
    expect(foreign.body).not.toHaveProperty('code');
  });

  it('limits link lookups apart from PIN attempts', async () => {
    const ctx = await buildTestApp({ RATE_LIMIT_ENABLED: 'true' });
    const lookup = () => request(ctx.app).get(`${PORTAL}/invitations/${'a'.repeat(64)}`);
    for (let index = 0; index < 30; index += 1) expect((await lookup()).status).toBe(404);
    expect((await lookup()).status).toBe(429);
    const attempt = await request(ctx.app).post(`${PORTAL}/invitations/${'a'.repeat(64)}/login`).send({ pin: PIN });
    expect(attempt.status).toBe(404);
  });

  it('rejects a request from a foreign origin', async () => {
    const ctx = await buildTestApp();
    const res = await request(ctx.app).post(`${PORTAL}/logout`).set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });
});

describe('isolation between her session and the patient session', () => {
  it('her cookie opens nothing in the portal, even renamed', async () => {
    const ctx = await buildTestApp();
    const renamed = ctx.owner.replace('access_token=', 'portal_access=');
    for (const cookie of [ctx.owner, renamed]) {
      expect((await request(ctx.app).get(`${PORTAL}/me`).set('Cookie', cookie)).status).toBe(401);
      expect((await request(ctx.app).get(`${PORTAL}/week`).set('Cookie', cookie)).status).toBe(401);
    }
  });

  it('a patient cookie opens nothing of hers, even renamed', async () => {
    const ctx = await buildTestApp();
    const { patient, access, refresh } = await enroll(ctx);
    const renamed = access.replace('portal_access=', 'access_token=');
    const asRefresh = refresh.replace('portal_refresh=', 'refresh_token=');
    for (const url of ['/auth/me', '/patients', `/patients/${patient.id}`, `/patients/${patient.id}/portal-access`]) {
      expect((await request(ctx.app).get(`${BASE}${url}`).set('Cookie', [access, renamed])).status).toBe(401);
    }
    expect((await request(ctx.app).post(`${BASE}/auth/refresh`).set('Cookie', asRefresh)).status).toBe(401);
  });

  it('a signed token for a patient who was never invited is refused', async () => {
    const ctx = await buildTestApp();
    const patient = await seedPortalPatient();
    const forged = `portal_access=${createJwtService({ env: ctx.env }).signPortalAccess(patient.id, 1)}`;
    expect((await request(ctx.app).get(`${PORTAL}/me`).set('Cookie', forged)).status).toBe(403);
  });
});
