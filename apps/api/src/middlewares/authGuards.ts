import type { RequestHandler } from 'express';
import { ACCESS_COOKIE, CHALLENGE_COOKIE } from '../config/auth';
import type { AuthService } from '../services/authService';
import type { ChallengePurpose } from '../services/jwtService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { readCookie } from '../utils/authCookies';

type GuardDeps = {
  authService: Pick<AuthService, 'authenticateAccess' | 'authenticateChallenge'>;
};

// Full session: the access cookie. Sets req.auth. Mount with router.use(protect) at the top of every private router.
const createProtect = ({ authService }: GuardDeps): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const token = readCookie(req, ACCESS_COOKIE);
    if (!token) throw new AppError('Inicia sesión para continuar.', 401);
    req.auth = await authService.authenticateAccess(token);
    next();
  });

// One login step: the challenge cookie, for one specific purpose. Sets req.challenge. Never opens a session.
const createRequireChallenge = ({ authService }: GuardDeps, purpose: ChallengePurpose): RequestHandler =>
  asyncHandler(async (req, _res, next) => {
    const token = readCookie(req, CHALLENGE_COOKIE);
    if (!token) throw new AppError('Tu verificación venció. Inicia sesión de nuevo.', 401);
    req.challenge = await authService.authenticateChallenge(token, purpose);
    next();
  });

export { createProtect, createRequireChallenge };
