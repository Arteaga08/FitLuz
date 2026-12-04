import type { CookieOptions, Request, Response } from 'express';
import {
  ACCESS_COOKIE,
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_COOKIE_PATH,
  CHALLENGE_COOKIE,
  CHALLENGE_TTL_SECONDS,
  REFRESH_COOKIE,
} from '../config/auth';
import type { Env } from '../config/env';

type CookieEnv = Pick<Env, 'cookieSecure'>;
type RefreshCookieValue = { token: string; expiresAt: Date };

// `secure` comes from the explicit COOKIE_SECURE variable, never inferred from NODE_ENV.
const baseOptions = (env: CookieEnv): CookieOptions => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'strict',
});

const setSessionCookies = (res: Response, env: CookieEnv, accessToken: string, refresh: RefreshCookieValue): void => {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions(env),
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_COOKIE, refresh.token, {
    ...baseOptions(env),
    path: AUTH_COOKIE_PATH,
    maxAge: Math.max(refresh.expiresAt.getTime() - Date.now(), 0),
  });
};

const clearSessionCookies = (res: Response, env: CookieEnv): void => {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(env), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions(env), path: AUTH_COOKIE_PATH });
};

const setChallengeCookie = (res: Response, env: CookieEnv, token: string): void => {
  res.cookie(CHALLENGE_COOKIE, token, {
    ...baseOptions(env),
    path: AUTH_COOKIE_PATH,
    maxAge: CHALLENGE_TTL_SECONDS * 1000,
  });
};

const clearChallengeCookie = (res: Response, env: CookieEnv): void => {
  res.clearCookie(CHALLENGE_COOKIE, { ...baseOptions(env), path: AUTH_COOKIE_PATH });
};

const readCookie = (req: Request, name: string): string | undefined => {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

export { clearChallengeCookie, clearSessionCookies, readCookie, setChallengeCookie, setSessionCookies };
