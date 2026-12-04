import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Consent } from '../../src/models/Consent';
import { Patient } from '../../src/models/Patient';
import { createTestUser } from '../helpers/authFixtures';
import { NOTICE_TEXT, accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('public_consent_routes_test');

const BASE = '/api/v1';
const GENERIC = 'Este enlace no es válido o ya venció.';

const buildTestApp = (options: { rateLimit?: boolean } = {}) => {
  const env = createTestEnv(options.rateLimit ? { RATE_LIMIT_ENABLED: 'true' } : {});
  return { env, app: buildApp({ env, logger: createLogger(env), isDbReady: () => true }) };
};

// Publishes a notice and issues a link through the private API, exactly like the real flow.
const issueLink = async (ctx: ReturnType<typeof buildTestApp>) => {
  const cookie = accessCookie(ctx.env, await createTestUser());
  await request(ctx.app).patch(`${BASE}/settings`).set('Cookie', cookie).send({ clinicName: 'Consultorio Luz' });
  await request(ctx.app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: NOTICE_TEXT });
  const created = await request(ctx.app).post(`${BASE}/patients`).set('Cookie', cookie).send({
    firstName: 'María',
    lastName: 'Pérez',
    phone: '+525512345678',
    birthDate: '1990-05-14',
    sex: 'female',
    heightCm: 165,
  });
  const patientId = created.body.data.id as string;
  const link = await request(ctx.app).post(`${BASE}/patients/${patientId}/consent-link`).set('Cookie', cookie);
  const token = (link.body.data.url as string).split('/').pop() as string;
  return { cookie, patientId, token };
};

describe('public routes need no session', () => {
  it('serves the current notice with no-store', async () => {
    const ctx = buildTestApp();
    expect((await request(ctx.app).get(`${BASE}/public/privacy-notice`)).status).toBe(404);
    await issueLink(ctx);
    const res = await request(ctx.app).get(`${BASE}/public/privacy-notice`);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({ clinicName: 'Consultorio Luz', notice: { version: 1, text: NOTICE_TEXT.trim() } });
  });

  it('previews the link showing only clinic and notice, never patient data', async () => {
    const ctx = buildTestApp();
    const { token } = await issueLink(ctx);
    const res = await request(ctx.app).get(`${BASE}/public/consent/${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.clinicName).toBe('Consultorio Luz');
    expect(JSON.stringify(res.body)).not.toMatch(/María|5512345678/);
  });
});

describe('POST /public/consent/:token', () => {
  it('records the consent once and flips the patient to accepted', async () => {
    const ctx = buildTestApp();
    const { cookie, patientId, token } = await issueLink(ctx);
    const res = await request(ctx.app)
      .post(`${BASE}/public/consent/${token}`)
      .set('User-Agent', 'Mozilla/5.0 (route test)')
      .send({ noticeVersion: 1 });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const record = await Consent.findOne({ patientId });
    expect(record).toMatchObject({ noticeVersion: 1, userAgent: 'Mozilla/5.0 (route test)' });
    expect(record?.ip).toBeTruthy();
    const detail = await request(ctx.app).get(`${BASE}/patients/${patientId}`).set('Cookie', cookie);
    expect(detail.body.data).toMatchObject({ consentStatus: 'accepted', consent: { noticeVersion: 1 } });
    const again = await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 });
    expect(again.status).toBe(404);
    expect(again.body.message).toBe(GENERIC);
    expect(await AuditLog.countDocuments({ action: 'consent.accepted' })).toBe(1);
  });

  it('shows renewal_required after a newer notice is published', async () => {
    const ctx = buildTestApp();
    const { cookie, patientId, token } = await issueLink(ctx);
    await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 });
    await request(ctx.app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: `${NOTICE_TEXT} v2` });
    const detail = await request(ctx.app).get(`${BASE}/patients/${patientId}`).set('Cookie', cookie);
    expect(detail.body.data.consentStatus).toBe('renewal_required');
    expect((await request(ctx.app).get(`${BASE}/patients?limit=5`).set('Cookie', cookie)).body.data[0].consentStatus).toBe('renewal_required');
  });

  it('answers 409 when the page shows an outdated notice, and keeps the link usable', async () => {
    const ctx = buildTestApp();
    const { cookie, token } = await issueLink(ctx);
    await request(ctx.app).post(`${BASE}/privacy-notices`).set('Cookie', cookie).send({ text: `${NOTICE_TEXT} v2` });
    expect((await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 })).status).toBe(409);
    expect((await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 2 })).status).toBe(200);
  });

  it('answers the same generic 404 for malformed and unknown tokens, on GET and POST', async () => {
    const { app } = buildTestApp();
    for (const token of ['abc', 'z'.repeat(64), 'a'.repeat(64)]) {
      const get = await request(app).get(`${BASE}/public/consent/${token}`);
      const post = await request(app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 });
      expect([get.status, post.status]).toEqual([404, 404]);
      expect([get.body.message, post.body.message]).toEqual([GENERIC, GENERIC]);
    }
  });

  it('answers 400 when the notice version is missing', async () => {
    const ctx = buildTestApp();
    const { token } = await issueLink(ctx);
    expect((await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({})).status).toBe(400);
  });

  it('does not let the previous link work after a new one is issued', async () => {
    const ctx = buildTestApp();
    const { cookie, patientId, token } = await issueLink(ctx);
    const second = await request(ctx.app).post(`${BASE}/patients/${patientId}/consent-link`).set('Cookie', cookie);
    const newToken = (second.body.data.url as string).split('/').pop();
    expect((await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 })).status).toBe(404);
    expect((await request(ctx.app).post(`${BASE}/public/consent/${newToken}`).send({ noticeVersion: 1 })).status).toBe(200);
  });
});

describe('public rate limit', () => {
  it('blocks the 21st request from the same IP in the window', async () => {
    const { app } = buildTestApp({ rateLimit: true });
    for (let i = 0; i < 20; i += 1) {
      expect((await request(app).get(`${BASE}/public/consent/${'a'.repeat(64)}`)).status).toBe(404);
    }
    const blocked = await request(app).get(`${BASE}/public/consent/${'a'.repeat(64)}`);
    expect(blocked.status).toBe(429);
  });
});

describe('deleting a patient keeps the consent evidence', () => {
  it('removes the record and its link but leaves the Consent', async () => {
    const ctx = buildTestApp();
    const { cookie, patientId, token } = await issueLink(ctx);
    await request(ctx.app).post(`${BASE}/public/consent/${token}`).send({ noticeVersion: 1 });
    await request(ctx.app).patch(`${BASE}/patients/${patientId}/status`).set('Cookie', cookie).send({ status: 'inactive' });
    expect((await request(ctx.app).delete(`${BASE}/patients/${patientId}`).set('Cookie', cookie)).status).toBe(200);
    expect(await Patient.countDocuments()).toBe(0);
    expect(await Consent.countDocuments()).toBe(1);
  });
});
