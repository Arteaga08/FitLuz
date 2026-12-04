import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { AuditLog } from '../../src/models/AuditLog';
import { Settings } from '../../src/models/Settings';
import { createTestUser } from '../helpers/authFixtures';
import { attachOptions, buildImage, buildLargeBuffer, createTestExercise } from '../helpers/libraryFixtures';
import { accessCookie } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { createTestEnv } from '../helpers/testEnv';

useTestDatabase('settings_logo_routes_test');

const env = createTestEnv();
const BASE = '/api/v1/settings';
const makeApp = (appEnv = env) => buildApp({ env: appEnv, logger: createLogger(appEnv), isDbReady: () => true });
const app = makeApp();
const signIn = async (appEnv = env) => accessCookie(appEnv, await createTestUser());

describe('PUT and DELETE /settings/logo', () => {
  it.each(['put', 'delete'] as const)('%s requires a session', async (method) => {
    expect((await request(app)[method](`${BASE}/logo`)).status).toBe(401);
  });

  it('uploads the logo, answers with the settings and never leaks the storage id', async () => {
    const cookie = await signIn();
    const res = await request(app).put(`${BASE}/logo`).set('Cookie', cookie).attach('logo', buildImage('png'), attachOptions('png'));
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.message).toBe('Logo actualizado.');
    expect(res.body.data.logo).toMatch(/^https:\/\/stub\.invalid\/branding\//);
    expect(JSON.stringify(res.body)).not.toMatch(/publicId/i);
    const settings = await request(app).get(BASE).set('Cookie', cookie);
    expect(settings.body.data.logo).toBe(res.body.data.logo);
    expect(JSON.stringify(settings.body)).not.toMatch(/publicId/i);
  });

  it('removes the logo, idempotently', async () => {
    const cookie = await signIn();
    await request(app).put(`${BASE}/logo`).set('Cookie', cookie).attach('logo', buildImage('jpeg'), attachOptions('jpeg'));
    const removed = await request(app).delete(`${BASE}/logo`).set('Cookie', cookie);
    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({ message: 'Logo eliminado.', data: { logo: null } });
    expect((await request(app).delete(`${BASE}/logo`).set('Cookie', cookie)).status).toBe(200);
  });

  it('rejects HTML disguised as PNG, a GIF, a missing file and a heavy file', async () => {
    const cookie = await signIn();
    const put = () => request(app).put(`${BASE}/logo`).set('Cookie', cookie);
    expect((await put().attach('logo', Buffer.from('<svg onload=alert(1)>'), attachOptions('png'))).status).toBe(400);
    expect((await put().attach('logo', buildImage('gif'), attachOptions('gif'))).status).toBe(400);
    const none = await put();
    expect(none.status).toBe(400);
    expect(none.body.message).toBe('Elige una imagen para subir.');
    const heavy = await put().attach('logo', buildLargeBuffer('png', 2 * 1024 * 1024 + 1024), attachOptions('png'));
    expect(heavy.status).toBe(413);
    expect(await Settings.countDocuments({ logo: { $ne: null } })).toBe(0);
  });

  it('audits only the action', async () => {
    const cookie = await signIn();
    await request(app).put(`${BASE}/logo`).set('Cookie', cookie).attach('logo', buildImage('webp'), attachOptions('webp'));
    await request(app).delete(`${BASE}/logo`).set('Cookie', cookie);
    const entries = await AuditLog.find({ action: /^settings\.logo_/ }).sort({ createdAt: 1, _id: 1 });
    expect(entries.map((entry) => entry.action)).toEqual(['settings.logo_updated', 'settings.logo_removed']);
    expect(JSON.stringify(entries)).not.toMatch(/stub\.invalid|publicId/);
  });
});

describe('PATCH /settings', () => {
  it('ignores a logo sent in the body', async () => {
    const cookie = await signIn();
    const res = await request(app).patch(BASE).set('Cookie', cookie).send({ clinicName: 'Consultorio', logo: 'https://evil.example/x.png' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ clinicName: 'Consultorio', logo: null });
  });
});

describe('upload rate limit', () => {
  it('shares 20 uploads per window between the exercise photo and the logo, then answers 429', async () => {
    const limitedEnv = createTestEnv({ RATE_LIMIT_ENABLED: 'true' });
    const limitedApp = makeApp(limitedEnv);
    const cookie = await signIn(limitedEnv);
    const exercise = await createTestExercise();
    for (let index = 0; index < 10; index += 1) {
      const photo = await request(limitedApp).put(`/api/v1/exercises/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('png'), attachOptions('png'));
      expect(photo.status).toBe(200);
      const logo = await request(limitedApp).put(`${BASE}/logo`).set('Cookie', cookie).attach('logo', buildImage('png'), attachOptions('png'));
      expect(logo.status).toBe(200);
    }
    const blockedLogo = await request(limitedApp).put(`${BASE}/logo`).set('Cookie', cookie).attach('logo', buildImage('png'), attachOptions('png'));
    expect(blockedLogo.status).toBe(429);
    const blockedPhoto = await request(limitedApp).put(`/api/v1/exercises/${exercise.id}/image`).set('Cookie', cookie).attach('image', buildImage('png'), attachOptions('png'));
    expect(blockedPhoto.status).toBe(429);
  });
});
