import type { RequestHandler } from 'express';
import { PORTAL_ACCESS_COOKIE } from '../config/portal';
import type { PortalAuthService } from '../services/portalAuthService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { readCookie } from '../utils/authCookies';

// Patient session: only the portal cookie. Sets req.portal after checking every cut (see portalAccessRules).
const createPortalProtect = ({ portalAuthService }: { portalAuthService: Pick<PortalAuthService, 'authenticate'> }): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const token = readCookie(req, PORTAL_ACCESS_COOKIE);
    if (!token) throw new AppError('Entra de nuevo con tu PIN.', 401);
    req.portal = await portalAuthService.authenticate(token);
    next();
  });

export { createPortalProtect };
