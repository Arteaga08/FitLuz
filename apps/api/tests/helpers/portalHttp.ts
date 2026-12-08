import request from 'supertest';
import type { Response } from 'supertest';
import { expect } from 'vitest';
import { buildApp } from '../../src/app';
import { createLogger } from '../../src/config/logger';
import { createTestUser } from './authFixtures';
import { accessCookie } from './patientFixtures';
import { PIN, seedPortalPatient, tokenFromUrl } from './portalFixtures';
import { createTestEnv } from './testEnv';

const BASE = '/api/v1';
const PORTAL = `${BASE}/portal`;

const buildTestApp = async (overrides: Record<string, string> = {}) => {
  const env = createTestEnv(overrides);
  const app = buildApp({ env, logger: createLogger(env), isDbReady: () => true });
  return { env, app, owner: accessCookie(env, await createTestUser()) };
};
type Context = Awaited<ReturnType<typeof buildTestApp>>;

const setCookies = (res: Response): string[] => ([] as string[]).concat(res.headers['set-cookie'] ?? []);
const cookiePair = (res: Response, name: string): string =>
  setCookies(res).find((cookie) => cookie.startsWith(`${name}=`))?.split(';')[0] ?? '';

const invite = async ({ app, owner }: Context, patientId: string): Promise<string> => {
  const res = await request(app).post(`${BASE}/patients/${patientId}/portal-access/invitation`).set('Cookie', owner);
  expect(res.status).toBe(201);
  return tokenFromUrl(res.body.data.url);
};

const enroll = async (ctx: Context, overrides: Record<string, unknown> = {}) => {
  const patient = await seedPortalPatient(overrides);
  const token = await invite(ctx, patient.id);
  const res = await request(ctx.app).post(`${PORTAL}/invitations/${token}/accept`).send({ pin: PIN });
  expect(res.status).toBe(200);
  return {
    patient,
    res,
    access: cookiePair(res, 'portal_access'),
    refresh: cookiePair(res, 'portal_refresh'),
    device: cookiePair(res, 'portal_device'),
  };
};

export { BASE, PORTAL, buildTestApp, cookiePair, enroll, invite, setCookies };
export type { Context };
