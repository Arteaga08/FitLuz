import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  clearChallengeCookie,
  clearSessionCookies,
  readCookie,
  setChallengeCookie,
  setSessionCookies,
} from '../../src/utils/authCookies';

const buildApp = (cookieSecure: boolean) => {
  const env = { cookieSecure };
  const app = express();
  app.use(cookieParser());
  app.get('/session', (_req, res) => {
    setSessionCookies(res, env, 'access-value', { token: 'refresh-value', expiresAt: new Date(Date.now() + 7 * 86_400_000) });
    res.end();
  });
  app.get('/challenge', (_req, res) => {
    setChallengeCookie(res, env, 'challenge-value');
    res.end();
  });
  app.get('/clear', (_req, res) => {
    clearSessionCookies(res, env);
    clearChallengeCookie(res, env);
    res.end();
  });
  app.get('/read', (req, res) => {
    res.json({ present: readCookie(req, 'access_token') ?? null, missing: readCookie(req, 'nope') ?? null });
  });
  return app;
};

const cookieLine = (lines: string[], name: string): string => lines.find((line) => line.startsWith(`${name}=`)) ?? '';

describe('authCookies', () => {
  it('sets access and refresh as HttpOnly + SameSite=Strict with their own paths and lifetimes', async () => {
    const res = await request(buildApp(false)).get('/session');
    const lines = res.headers['set-cookie'] as unknown as string[];
    const access = cookieLine(lines, 'access_token');
    const refresh = cookieLine(lines, 'refresh_token');
    for (const line of [access, refresh]) {
      expect(line).toMatch(/HttpOnly/i);
      expect(line).toMatch(/SameSite=Strict/i);
      expect(line).not.toMatch(/Secure/i);
    }
    expect(access).toMatch(/Path=\/;/);
    expect(access).toMatch(/Max-Age=900/);
    expect(refresh).toMatch(/Path=\/api\/v1\/auth/);
    expect(refresh).toMatch(/Max-Age=60\d{4}/); // about 7 days
  });

  it('marks every cookie Secure when COOKIE_SECURE is on', async () => {
    const res = await request(buildApp(true)).get('/session');
    const lines = res.headers['set-cookie'] as unknown as string[];
    expect(cookieLine(lines, 'access_token')).toMatch(/Secure/i);
    expect(cookieLine(lines, 'refresh_token')).toMatch(/Secure/i);
  });

  it('sets the challenge cookie for 5 minutes on the auth path only', async () => {
    const res = await request(buildApp(false)).get('/challenge');
    const line = cookieLine(res.headers['set-cookie'] as unknown as string[], 'challenge_token');
    expect(line).toMatch(/HttpOnly/i);
    expect(line).toMatch(/SameSite=Strict/i);
    expect(line).toMatch(/Path=\/api\/v1\/auth/);
    expect(line).toMatch(/Max-Age=300/);
  });

  it('clears all three cookies with an already expired date', async () => {
    const res = await request(buildApp(false)).get('/clear');
    const lines = res.headers['set-cookie'] as unknown as string[];
    for (const name of ['access_token', 'refresh_token', 'challenge_token']) {
      expect(cookieLine(lines, name)).toMatch(/Expires=Thu, 01 Jan 1970/);
    }
  });

  it('reads a cookie only when it holds a non-empty string', async () => {
    const res = await request(buildApp(false)).get('/read').set('Cookie', 'access_token=abc');
    expect(res.body).toEqual({ present: 'abc', missing: null });
    const empty = await request(buildApp(false)).get('/read').set('Cookie', 'access_token=');
    expect(empty.body.present).toBeNull();
  });
});
