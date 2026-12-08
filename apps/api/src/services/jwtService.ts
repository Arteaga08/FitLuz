import jwt from 'jsonwebtoken';
import { ACCESS_TOKEN_TTL_SECONDS, CHALLENGE_TTL_SECONDS } from '../config/auth';
import type { Env } from '../config/env';
import { AppError } from '../utils/AppError';

type ChallengePurpose = '2fa_challenge' | '2fa_enroll';
type TokenPurpose = 'access' | ChallengePurpose;
type VerifiedToken = { userId: string; sessionVersion: number };

// The patient side has its own purpose and its own claims, so neither verify accepts the other's token.
const PORTAL_PURPOSE = 'portal_access';
type VerifiedPortalToken = { patientId: string; generation: number };

type JwtServiceDeps = { env: Pick<Env, 'jwtSecret'> };

// Pinned on every verify call: safety must not depend on the library's defaults (algorithm confusion).
const ALGORITHM = 'HS256';

const createJwtService = ({ env }: JwtServiceDeps) => {
  const sign = (purpose: TokenPurpose, userId: string, sessionVersion: number, ttlSeconds: number): string =>
    jwt.sign({ sub: userId, sv: sessionVersion, purpose }, env.jwtSecret, { algorithm: ALGORITHM, expiresIn: ttlSeconds });

  // Signature and expiry failures throw JsonWebTokenError / TokenExpiredError; the global error handler maps both to 401.
  const verify = (token: string, purpose: TokenPurpose): VerifiedToken => {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    if (
      typeof decoded === 'string' ||
      decoded.purpose !== purpose ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.sv !== 'number'
    ) {
      throw new AppError('Tu sesión ya no es válida. Inicia sesión de nuevo.', 401);
    }
    return { userId: decoded.sub, sessionVersion: decoded.sv };
  };

  const signPortalAccess = (patientId: string, generation: number): string =>
    jwt.sign({ sub: patientId, gen: generation, purpose: PORTAL_PURPOSE }, env.jwtSecret, {
      algorithm: ALGORITHM,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });

  const verifyPortalAccess = (token: string): VerifiedPortalToken => {
    const decoded = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    if (
      typeof decoded === 'string' ||
      decoded.purpose !== PORTAL_PURPOSE ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.gen !== 'number'
    ) {
      throw new AppError('Tu sesión ya no es válida. Entra de nuevo con tu PIN.', 401);
    }
    return { patientId: decoded.sub, generation: decoded.gen };
  };

  return {
    signPortalAccess,
    verifyPortalAccess,
    signAccess: (userId: string, sessionVersion: number): string =>
      sign('access', userId, sessionVersion, ACCESS_TOKEN_TTL_SECONDS),
    signChallenge: (purpose: ChallengePurpose, userId: string, sessionVersion: number): string =>
      sign(purpose, userId, sessionVersion, CHALLENGE_TTL_SECONDS),
    verifyAccess: (token: string): VerifiedToken => verify(token, 'access'),
    verifyChallenge: (token: string, purpose: ChallengePurpose): VerifiedToken => verify(token, purpose),
  };
};

type JwtService = ReturnType<typeof createJwtService>;

export { createJwtService };
export type { ChallengePurpose, JwtService, VerifiedPortalToken, VerifiedToken };
