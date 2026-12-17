import type { PortalMeDto } from '@app/shared';
import type { Env } from '../config/env';
import { PORTAL_DEVICE_COOKIE, PORTAL_REFRESH_COOKIE } from '../config/portal';
import type { PortalAuthService } from '../services/portalAuthService';
import type { PortalRoutineService } from '../services/portalRoutineService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { readCookie } from '../utils/authCookies';
import { clearPortalSessionCookies, setPortalDeviceCookie, setPortalSessionCookies } from '../utils/portalCookies';
import { sendResponse } from '../utils/sendResponse';

type PortalControllerDeps = {
  portalAuthService: PortalAuthService;
  portalRoutineService: PortalRoutineService;
  env: Pick<Env, 'cookieSecure'>;
};

// An unknown browser and a missing cookie get the same answer from the service.
const NO_DEVICE = '';

const createPortalController = ({ portalAuthService, portalRoutineService, env }: PortalControllerDeps) => ({
  acceptInvitation: asyncHandler(async (req, res) => {
    const { pin } = req.body as { pin: string };
    const { deviceToken, ...tokens } = await portalAuthService.acceptInvitation(String(req.params.token), pin);
    setPortalSessionCookies(res, env, tokens);
    setPortalDeviceCookie(res, env, deviceToken);
    sendResponse(res, { message: 'Listo, ya puedes entrar.' });
  }),
  lookupLink: asyncHandler(async (req, res) => {
    const data = await portalAuthService.lookupLink(String(req.params.token));
    sendResponse(res, { message: 'Tu enlace.', data });
  }),
  loginWithLink: asyncHandler(async (req, res) => {
    const { pin } = req.body as { pin: string };
    const current = readCookie(req, PORTAL_DEVICE_COOKIE);
    const { deviceToken, ...tokens } = await portalAuthService.loginWithLink(String(req.params.token), pin, current);
    setPortalSessionCookies(res, env, tokens);
    setPortalDeviceCookie(res, env, deviceToken);
    sendResponse(res, { message: 'Entraste.' });
  }),
  login: asyncHandler(async (req, res) => {
    const { pin } = req.body as { pin: string };
    const tokens = await portalAuthService.login(readCookie(req, PORTAL_DEVICE_COOKIE) ?? NO_DEVICE, pin);
    setPortalSessionCookies(res, env, tokens);
    sendResponse(res, { message: 'Entraste.' });
  }),
  refresh: asyncHandler(async (req, res) => {
    const token = readCookie(req, PORTAL_REFRESH_COOKIE);
    if (!token) throw new AppError('Entra de nuevo con tu PIN.', 401);
    setPortalSessionCookies(res, env, await portalAuthService.refresh(token));
    sendResponse(res, { message: 'Sesión renovada.' });
  }),
  logout: asyncHandler(async (req, res) => {
    const token = readCookie(req, PORTAL_REFRESH_COOKIE);
    if (token) await portalAuthService.logout(token);
    clearPortalSessionCookies(res, env);
    sendResponse(res, { message: 'Sesión cerrada.' });
  }),
  me: asyncHandler(async (req, res) => {
    const { firstName, accessExpiresAt } = req.portal!;
    const data: PortalMeDto = { firstName, accessExpiresAt: accessExpiresAt.toISOString() };
    sendResponse(res, { message: 'Tu acceso.', data });
  }),
  week: asyncHandler(async (req, res) => {
    const { week } = req.query as unknown as { week?: number };
    sendResponse(res, { message: 'Tu rutina.', data: await portalRoutineService.getWeek(req.portal!.patientId, week) });
  }),
});

export { createPortalController };
