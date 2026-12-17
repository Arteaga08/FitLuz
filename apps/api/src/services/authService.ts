import type { AuthNextStep, AuthUser } from '@app/shared';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { getDecoyHash, verifyPassword } from '../utils/passwordHash';
import type { AuditService } from './auditService';
import type { ChallengePurpose, JwtService } from './jwtService';
import type { IssuedRefresh, SessionMeta, SessionService } from './sessionService';
import type { TotpService } from './totpService';

type AuthServiceDeps = {
  jwt: JwtService;
  sessions: SessionService;
  totp: TotpService;
  audit: Pick<AuditService, 'record'>;
};

type LoginInput = { email: string; password: string; ip?: string | undefined };
type LoginResult = { next: AuthNextStep; challengeToken: string };
type OpenedSession = { accessToken: string; refresh: IssuedRefresh };

const INVALID_CREDENTIALS_MESSAGE = 'Correo o contraseña incorrectos.';
const INVALID_SESSION_MESSAGE = 'Tu sesión ya no es válida. Inicia sesión de nuevo.';

const createAuthService = ({ jwt, sessions, totp, audit }: AuthServiceDeps) => {
  // A token is only valid while the user still exists and has not had its sessions invalidated.
  const assertCurrent = async (userId: string, sessionVersion: number): Promise<void> => {
    const current = await User.exists({ _id: userId, sessionVersion });
    if (!current) throw new AppError(INVALID_SESSION_MESSAGE, 401);
  };

  const openSession = async (userId: string, meta: SessionMeta): Promise<OpenedSession> => {
    const user = await User.findById(userId).select('sessionVersion');
    if (!user) throw new AppError(INVALID_SESSION_MESSAGE, 401);
    const refresh = await sessions.issue(userId, user.sessionVersion);
    await audit.record({
      actorType: 'user',
      actorId: userId,
      action: 'auth.login_succeeded',
      module: 'auth',
      targetId: userId,
      ip: meta.ip,
    });
    return { accessToken: jwt.signAccess(userId, user.sessionVersion), refresh };
  };

  // Step 1 of login: checks the password and hands out a short challenge, never a session.
  const login = async ({ email, password, ip }: LoginInput): Promise<LoginResult> => {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    // Compare against a decoy hash when the email is unknown so both paths take the same time.
    const passwordMatches = await verifyPassword(password, user?.password ?? (await getDecoyHash()));
    if (!user || !passwordMatches) {
      await audit.record({ actorType: 'system', action: 'auth.login_failed', module: 'auth', ip });
      throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401);
    }
    const next: AuthNextStep = user.twoFactor?.enabled ? 'verify' : 'setup';
    const purpose: ChallengePurpose = next === 'verify' ? '2fa_challenge' : '2fa_enroll';
    return { next, challengeToken: jwt.signChallenge(purpose, user.id, user.sessionVersion) };
  };

  const verifyTwoFactor = async (userId: string, code: string, meta: SessionMeta): Promise<OpenedSession> => {
    await totp.verify(userId, code, meta);
    return openSession(userId, meta);
  };

  const setupTwoFactor = (userId: string) => totp.setup(userId);

  const enableTwoFactor = async (userId: string, code: string, meta: SessionMeta): Promise<OpenedSession> => {
    await totp.enable(userId, code, meta);
    return openSession(userId, meta);
  };

  const refresh = async (rawToken: string, meta: SessionMeta): Promise<OpenedSession | null> => {
    const rotated = await sessions.rotate(rawToken, meta);
    if (!rotated) return null;
    // A family from before a password or 2FA reset is over, whether or not the revocation reached it.
    const current = await User.exists({ _id: rotated.userId, sessionVersion: rotated.sessionVersion });
    if (!current) {
      await sessions.revokeFamilyOf(rotated.refresh.token);
      return null;
    }
    return { accessToken: jwt.signAccess(rotated.userId, rotated.sessionVersion), refresh: rotated.refresh };
  };

  const logout = async (rawToken: string | undefined): Promise<void> => {
    if (rawToken) await sessions.revokeFamilyOf(rawToken);
  };

  const authenticateAccess = async (token: string): Promise<{ userId: string }> => {
    const { userId, sessionVersion } = jwt.verifyAccess(token);
    await assertCurrent(userId, sessionVersion);
    return { userId };
  };

  const authenticateChallenge = async (token: string, purpose: ChallengePurpose): Promise<{ userId: string }> => {
    const { userId, sessionVersion } = jwt.verifyChallenge(token, purpose);
    await assertCurrent(userId, sessionVersion);
    return { userId };
  };

  const getMe = async (userId: string): Promise<AuthUser> => {
    const user = await User.findById(userId);
    if (!user) throw new AppError(INVALID_SESSION_MESSAGE, 401);
    return { id: user.id, email: user.email, twoFactorEnabled: user.twoFactor?.enabled === true };
  };

  return {
    login,
    verifyTwoFactor,
    setupTwoFactor,
    enableTwoFactor,
    refresh,
    logout,
    authenticateAccess,
    authenticateChallenge,
    getMe,
  };
};

type AuthService = ReturnType<typeof createAuthService>;

export { createAuthService };
export type { AuthService, LoginInput, LoginResult, OpenedSession };
