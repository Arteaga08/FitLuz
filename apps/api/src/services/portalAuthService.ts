import { PORTAL_INVITATION_TOKEN_PATTERN, PORTAL_MAX_PIN_ATTEMPTS } from '../config/portal';
import { PatientAccess } from '../models/PatientAccess';
import { AppError } from '../utils/AppError';
import { hashPassword, verifyPassword } from '../utils/passwordHash';
import { isAcceptablePin } from '../utils/pinPolicy';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { JwtService } from './jwtService';
import type { PortalAccessRules } from './portalAccessRules';
import type { PortalSessionService } from './portalSessionService';
import type { IssuedRefresh } from './sessionService';

type PortalAuthDeps = {
  jwt: Pick<JwtService, 'signPortalAccess' | 'verifyPortalAccess'>;
  sessions: Pick<PortalSessionService, 'issue' | 'rotate' | 'revokeFamilyOf' | 'purgeForPatient'>;
  rules: Pick<PortalAccessRules, 'evaluate'>;
  now?: () => Date;
};

type PortalTokens = { accessToken: string; refresh: IssuedRefresh };

// One answer for a malformed, unknown, expired or used link: nothing to enumerate.
const invalidLink = () => new AppError('Este enlace no es válido o ya venció.', 404);
// 403 = only a new invitation helps; 401 = the PIN is enough; 423 = locked.
const accessEnded = () => new AppError('Tu acceso venció. Pídele a tu nutrióloga una invitación nueva.', 403);
const locked = () => new AppError('Bloqueamos tu acceso por varios intentos. Pídele a tu nutrióloga una invitación nueva.', 423);
const wrongPin = () => new AppError('Ese PIN no es correcto.', 401);
const sessionEnded = () => new AppError('Entra de nuevo con tu PIN.', 401);
const weakPin = () => new AppError('Elige un PIN de 6 números que no sea una secuencia ni el mismo número repetido.', 400);

const createPortalAuthService = ({ jwt, sessions, rules, now = () => new Date() }: PortalAuthDeps) => {
  const openSession = async (patientId: string, generation: number): Promise<PortalTokens> => ({
    accessToken: jwt.signPortalAccess(patientId, generation),
    refresh: await sessions.issue(patientId, generation),
  });

  const acceptInvitation = async (token: string, pin: string): Promise<PortalTokens & { deviceToken: string }> => {
    if (!PORTAL_INVITATION_TOKEN_PATTERN.test(token)) throw invalidLink();
    const invitationHash = hashToken(token);
    const pending = await PatientAccess.findOne({ invitationHash, status: 'invited', invitationExpiresAt: { $gt: now() } });
    if (!pending || !(await rules.evaluate(pending))) throw invalidLink();
    // Checked before the claim, so a rejected PIN does not spend the link.
    if (!isAcceptablePin(pin)) throw weakPin();
    const deviceToken = generateToken(32);
    // The claim is the update itself: of two simultaneous requests only one finds the invitation.
    const claimed = await PatientAccess.findOneAndUpdate(
      { _id: pending._id, invitationHash, status: 'invited' },
      {
        $set: { status: 'active', pinHash: await hashPassword(pin), deviceHash: hashToken(deviceToken), lastLoginAt: now() },
        $unset: { invitationHash: 1, invitationExpiresAt: 1 },
      },
      { returnDocument: 'after' },
    );
    if (!claimed) throw invalidLink();
    return { ...(await openSession(claimed.patientId.toString(), claimed.generation)), deviceToken };
  };

  // Only the access that was being tried: a newer invitation is left untouched.
  const lock = async (current: { _id: unknown; generation: number; status: 'active' }, patientId: string): Promise<void> => {
    const result = await PatientAccess.updateOne(current, { $set: { status: 'locked' } });
    if (result.modifiedCount > 0) await sessions.purgeForPatient(patientId);
  };

  const login = async (deviceToken: string, pin: string): Promise<PortalTokens> => {
    const access = await PatientAccess.findOne({ deviceHash: hashToken(deviceToken) });
    if (!access) throw accessEnded();
    if (access.status === 'locked') throw locked();
    if (access.status !== 'active' || !(await rules.evaluate(access))) throw accessEnded();
    const current = { _id: access._id, generation: access.generation, status: 'active' as const };
    // The attempt is counted before the PIN is compared: parallel requests cannot get more than the maximum.
    const attempt = await PatientAccess.findOneAndUpdate(
      { ...current, failedPinAttempts: { $lt: PORTAL_MAX_PIN_ATTEMPTS } },
      { $inc: { failedPinAttempts: 1 } },
      { returnDocument: 'after' },
    );
    const patientId = access.patientId.toString();
    if (!attempt?.pinHash) {
      await lock(current, patientId);
      throw locked();
    }
    if (!(await verifyPassword(pin, attempt.pinHash))) {
      if (attempt.failedPinAttempts < PORTAL_MAX_PIN_ATTEMPTS) throw wrongPin();
      await lock(current, patientId);
      throw locked();
    }
    const opened = await PatientAccess.updateOne(current, { $set: { failedPinAttempts: 0, lastLoginAt: now() } });
    if (opened.matchedCount === 0) throw locked();
    return openSession(patientId, access.generation);
  };

  const requireAccess = async (patientId: string, generation: number) => {
    const access = await PatientAccess.findOne({ patientId, generation, status: 'active' });
    const allowed = access ? await rules.evaluate(access) : null;
    if (!allowed) throw accessEnded();
    return allowed;
  };

  const authenticate = (accessToken: string) => {
    const { patientId, generation } = jwt.verifyPortalAccess(accessToken);
    return requireAccess(patientId, generation);
  };

  const refresh = async (refreshToken: string): Promise<PortalTokens> => {
    const rotated = await sessions.rotate(refreshToken);
    if (!rotated) throw sessionEnded();
    try {
      await requireAccess(rotated.patientId, rotated.generation);
    } catch (error) {
      await sessions.revokeFamilyOf(rotated.refresh.token);
      throw error;
    }
    return { accessToken: jwt.signPortalAccess(rotated.patientId, rotated.generation), refresh: rotated.refresh };
  };

  // The phone stays recognized: the next visit only needs the PIN.
  const logout = (refreshToken: string): Promise<void> => sessions.revokeFamilyOf(refreshToken);

  return { acceptInvitation, login, authenticate, refresh, logout };
};

type PortalAuthService = ReturnType<typeof createPortalAuthService>;

export { createPortalAuthService };
export type { PortalAuthService, PortalTokens };
