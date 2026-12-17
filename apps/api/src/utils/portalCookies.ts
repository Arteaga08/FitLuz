import type { CookieOptions, Response } from 'express';
import { ACCESS_TOKEN_TTL_SECONDS } from '../config/auth';
import type { Env } from '../config/env';
import {
  PORTAL_ACCESS_COOKIE,
  PORTAL_ACCESS_MAX_MS,
  PORTAL_COOKIE_PATH,
  PORTAL_DEVICE_COOKIE,
  PORTAL_REFRESH_COOKIE,
} from '../config/portal';
import type { PortalTokens } from '../services/portalAuthService';

type CookieEnv = Pick<Env, 'cookieSecure'>;

const baseOptions = (env: CookieEnv): CookieOptions => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'strict',
  path: PORTAL_COOKIE_PATH,
});

const setPortalSessionCookies = (res: Response, env: CookieEnv, { accessToken, refresh }: PortalTokens): void => {
  res.cookie(PORTAL_ACCESS_COOKIE, accessToken, { ...baseOptions(env), maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000 });
  res.cookie(PORTAL_REFRESH_COOKIE, refresh.token, {
    ...baseOptions(env),
    maxAge: Math.max(refresh.expiresAt.getTime() - Date.now(), 0),
  });
};

// The recognized browser. Lasts as long as the longest possible access; the server decides whether it still works.
const setPortalDeviceCookie = (res: Response, env: CookieEnv, deviceToken: string): void => {
  res.cookie(PORTAL_DEVICE_COOKIE, deviceToken, { ...baseOptions(env), maxAge: PORTAL_ACCESS_MAX_MS });
};

// Logout keeps the device cookie: the next visit only needs the PIN.
const clearPortalSessionCookies = (res: Response, env: CookieEnv): void => {
  res.clearCookie(PORTAL_ACCESS_COOKIE, baseOptions(env));
  res.clearCookie(PORTAL_REFRESH_COOKIE, baseOptions(env));
};

export { clearPortalSessionCookies, setPortalDeviceCookie, setPortalSessionCookies };
