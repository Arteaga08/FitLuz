import type { PortalLinkStepDto } from '@app/shared';
import { PORTAL_INVITATION_TOKEN_PATTERN, PORTAL_MAX_DEVICES, PORTAL_MAX_PIN_ATTEMPTS } from '../config/portal';
import { PatientAccess } from '../models/PatientAccess';
import { AppError } from '../utils/AppError';
import { hashPassword, verifyPassword } from '../utils/passwordHash';
import { isAcceptablePin } from '../utils/pinPolicy';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { JwtService } from './jwtService';
import type { AuditService } from './auditService';
import type { PortalAccessClosure } from './portalAccessClosure';
import type { PortalAccessRules, PortalIdentity } from './portalAccessRules';
import type { PortalSessionService } from './portalSessionService';
import type { IssuedRefresh } from './sessionService';

type PortalAuthDeps = {
  jwt: Pick<JwtService, 'signPortalAccess' | 'verifyPortalAccess'>;
  sessions: Pick<PortalSessionService, 'issue' | 'rotate' | 'revokeFamilyOf' | 'purgeForPatient'>;
  rules: Pick<PortalAccessRules, 'evaluate'>;
  closure: Pick<PortalAccessClosure, 'close'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

type PortalTokens = { accessToken: string; refresh: IssuedRefresh };
// What a successful entry with the link or the invitation gives: the session and the token of this browser.
type PortalEntry = PortalTokens & { deviceToken: string };
type ActiveAccess = {
  _id: unknown;
  patientId: { toString(): string };
  generation: number;
};

// One answer for a malformed, unknown, expired or revoked link: nothing to enumerate.
const invalidLink = () => new AppError('Este enlace no es válido o ya venció.', 404);
// 403 = only a new invitation helps; 401 = the PIN is enough; 423 = locked.
const accessEnded = () => new AppError('Tu acceso venció. Pídele a tu nutrióloga una invitación nueva.', 403, true, 'portal_access_ended');
const unknownDevice = () =>
  new AppError('No reconocemos este navegador. Entra con el enlace que te mandó tu nutrióloga.', 403, true, 'portal_device_unknown');
const locked = () => new AppError('Bloqueamos tu acceso por varios intentos. Pídele a tu nutrióloga una invitación nueva.', 423);
const wrongPin = () => new AppError('Ese PIN no es correcto.', 401);
const sessionEnded = () => new AppError('Entra de nuevo con tu PIN.', 401);
const weakPin = () => new AppError('Elige un PIN de 6 números que no sea una secuencia ni el mismo número repetido.', 400);

const createPortalAuthService = ({ jwt, sessions, rules, closure, audit, now = () => new Date() }: PortalAuthDeps) => {
  // Whoever finds the access cut closes it, so it cannot come back by itself.
  const checkAccess = async (access: Parameters<typeof rules.evaluate>[0] & { generation: number }): Promise<PortalIdentity | null> => {
    const result = await rules.evaluate(access);
    if (result.allowed) return result.allowed;
    if (result.reason) await closure.close(access.patientId.toString(), result.reason, access.generation);
    return null;
  };

  const openSession = async (patientId: string, generation: number): Promise<PortalTokens> => ({
    accessToken: jwt.signPortalAccess(patientId, generation),
    refresh: await sessions.issue(patientId, generation),
  });

  const newDevice = () => {
    const token = generateToken(32);
    const at = now();
    return { token, entry: { hash: hashToken(token), createdAt: at, lastUsedAt: at } };
  };

  const acceptInvitation = async (token: string, pin: string): Promise<PortalEntry> => {
    if (!PORTAL_INVITATION_TOKEN_PATTERN.test(token)) throw invalidLink();
    const invitationHash = hashToken(token);
    const pending = await PatientAccess.findOne({ invitationHash, status: 'invited', invitationExpiresAt: { $gt: now() } });
    if (!pending || !(await checkAccess(pending))) throw invalidLink();
    // Checked before the claim, so a rejected PIN does not spend the invitation.
    if (!isAcceptablePin(pin)) throw weakPin();
    const device = newDevice();
    // The claim is the update itself: of two simultaneous requests only one finds the invitation.
    const claimed = await PatientAccess.findOneAndUpdate(
      { _id: pending._id, invitationHash, status: 'invited' },
      {
        $set: { status: 'active', pinHash: await hashPassword(pin), devices: [device.entry], lastLoginAt: now() },
        $unset: { invitationExpiresAt: 1 },
      },
      { returnDocument: 'after' },
    );
    if (!claimed) throw invalidLink();
    return { ...(await openSession(claimed.patientId.toString(), claimed.generation)), deviceToken: device.token };
  };

  // Only the access that was being tried: a newer invitation is left untouched.
  const lock = async (current: { _id: unknown; generation: number; status: 'active' }, patientId: string): Promise<void> => {
    const result = await PatientAccess.updateOne(current, { $set: { status: 'locked' } });
    if (result.modifiedCount === 0) return;
    await sessions.purgeForPatient(patientId);
    await audit.record({ actorType: 'system', action: 'portal_access.locked', module: 'portal', targetId: patientId });
  };

  // One counter per access, whether the PIN arrives with the link or from a recognized browser.
  const verifyPin = async (access: ActiveAccess, pin: string): Promise<void> => {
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
  };

  const login = async (deviceToken: string, pin: string): Promise<PortalTokens> => {
    const hash = hashToken(deviceToken);
    const access = await PatientAccess.findOne({ 'devices.hash': hash });
    if (!access) throw unknownDevice();
    if (access.status === 'locked') throw locked();
    if (access.status !== 'active' || !(await checkAccess(access))) throw accessEnded();
    await verifyPin(access, pin);
    await PatientAccess.updateOne({ _id: access._id, 'devices.hash': hash }, { $set: { 'devices.$.lastUsedAt': now() } });
    return openSession(access.patientId.toString(), access.generation);
  };

  // The access behind a personal link that can still be opened. A link with no PIN yet lasts only 7 days.
  const findByLink = async (token: string) => {
    if (!PORTAL_INVITATION_TOKEN_PATTERN.test(token)) throw invalidLink();
    const access = await PatientAccess.findOne({ invitationHash: hashToken(token) });
    if (!access) throw invalidLink();
    if (access.status === 'locked') throw locked();
    const expired = access.status === 'invited' && !(access.invitationExpiresAt && access.invitationExpiresAt > now());
    if (expired || !(await checkAccess(access))) throw invalidLink();
    return access;
  };

  // Tells the link page what to ask for, and nothing about the patient.
  const lookupLink = async (token: string): Promise<PortalLinkStepDto> => {
    const access = await findByLink(token);
    return { step: access.status === 'invited' ? 'create' : 'pin' };
  };

  // Keeps the token of a browser this access already knows; any other gets a new one.
  const recognize = async (access: ActiveAccess, currentToken: string | undefined): Promise<string> => {
    const current = { _id: access._id, generation: access.generation, status: 'active' as const };
    if (currentToken) {
      const known = await PatientAccess.updateOne(
        { ...current, 'devices.hash': hashToken(currentToken) },
        { $set: { 'devices.$.lastUsedAt': now() } },
      );
      if (known.matchedCount > 0) return currentToken;
    }
    const device = newDevice();
    const added = await PatientAccess.updateOne(current, {
      $push: { devices: { $each: [device.entry], $sort: { lastUsedAt: -1 }, $slice: PORTAL_MAX_DEVICES } },
    });
    if (added.matchedCount === 0) throw invalidLink();
    return device.token;
  };

  const loginWithLink = async (token: string, pin: string, currentToken?: string): Promise<PortalEntry> => {
    const access = await findByLink(token);
    if (access.status !== 'active') throw invalidLink();
    await verifyPin(access, pin);
    const deviceToken = await recognize(access, currentToken);
    return { ...(await openSession(access.patientId.toString(), access.generation)), deviceToken };
  };

  const requireAccess = async (patientId: string, generation: number) => {
    const access = await PatientAccess.findOne({ patientId, generation, status: 'active' });
    const allowed = access ? await checkAccess(access) : null;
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

  // The browser stays recognized: the next visit only needs the PIN.
  const logout = (refreshToken: string): Promise<void> => sessions.revokeFamilyOf(refreshToken);

  return { acceptInvitation, lookupLink, loginWithLink, login, authenticate, refresh, logout };
};

type PortalAuthService = ReturnType<typeof createPortalAuthService>;

export { createPortalAuthService };
export type { PortalAuthService, PortalTokens };
