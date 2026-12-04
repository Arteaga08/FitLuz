import type { AuthNextStep } from '@app/shared';
import type { Request } from 'express';
import { REFRESH_COOKIE } from '../config/auth';
import type { Env } from '../config/env';
import type { AuthService } from '../services/authService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  clearChallengeCookie,
  clearSessionCookies,
  readCookie,
  setChallengeCookie,
  setSessionCookies,
} from '../utils/authCookies';
import { sendResponse } from '../utils/sendResponse';

type AuthControllerDeps = {
  authService: AuthService;
  env: Pick<Env, 'cookieSecure'>;
};

const NEXT_STEP_MESSAGES: Record<AuthNextStep, string> = {
  verify: 'Ingresa el código de tu app de autenticación.',
  setup: 'Configura tu app de autenticación para continuar.',
};

const challengeUserId = (req: Request): string => {
  if (!req.challenge) throw new AppError('Tu verificación venció. Inicia sesión de nuevo.', 401);
  return req.challenge.userId;
};

const authUserId = (req: Request): string => {
  if (!req.auth) throw new AppError('Inicia sesión para continuar.', 401);
  return req.auth.userId;
};

const createAuthController = ({ authService, env }: AuthControllerDeps) => {
  const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const { next, challengeToken } = await authService.login({ email, password, ip: req.ip });
    setChallengeCookie(res, env, challengeToken);
    sendResponse<{ next: AuthNextStep }>(res, { message: NEXT_STEP_MESSAGES[next], data: { next } });
  });

  const verifyTwoFactor = asyncHandler(async (req, res) => {
    const { code } = req.body as { code: string };
    const session = await authService.verifyTwoFactor(challengeUserId(req), code, { ip: req.ip });
    clearChallengeCookie(res, env);
    setSessionCookies(res, env, session.accessToken, session.refresh);
    sendResponse(res, { message: 'Sesión iniciada.' });
  });

  const setupTwoFactor = asyncHandler(async (req, res) => {
    const setup = await authService.setupTwoFactor(challengeUserId(req));
    sendResponse(res, { message: 'Escanea el código con tu app de autenticación.', data: setup });
  });

  const enableTwoFactor = asyncHandler(async (req, res) => {
    const { code } = req.body as { code: string };
    const session = await authService.enableTwoFactor(challengeUserId(req), code, { ip: req.ip });
    clearChallengeCookie(res, env);
    setSessionCookies(res, env, session.accessToken, session.refresh);
    sendResponse(res, { message: 'Listo, la verificación en dos pasos quedó activa.' });
  });

  const refresh = asyncHandler(async (req, res) => {
    const rawToken = readCookie(req, REFRESH_COOKIE);
    const session = rawToken ? await authService.refresh(rawToken, { ip: req.ip }) : null;
    if (!session) {
      // Cookies set before throwing still reach the client: the error handler only writes the body.
      clearSessionCookies(res, env);
      throw new AppError('Tu sesión venció. Inicia sesión de nuevo.', 401);
    }
    setSessionCookies(res, env, session.accessToken, session.refresh);
    sendResponse(res, { message: 'Sesión renovada.' });
  });

  const logout = asyncHandler(async (req, res) => {
    await authService.logout(readCookie(req, REFRESH_COOKIE));
    clearSessionCookies(res, env);
    clearChallengeCookie(res, env);
    sendResponse(res, { message: 'Sesión cerrada.' });
  });

  const me = asyncHandler(async (req, res) => {
    sendResponse(res, { message: 'Sesión activa.', data: await authService.getMe(authUserId(req)) });
  });

  return { login, verifyTwoFactor, setupTwoFactor, enableTwoFactor, refresh, logout, me };
};

export { createAuthController };
