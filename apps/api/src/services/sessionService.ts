import { REFRESH_TOKEN_TTL_MS, SESSION_FAMILY_MAX_MS } from '../config/auth';
import { RefreshToken } from '../models/RefreshToken';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { AuditService } from './auditService';

type SessionServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

type SessionMeta = { ip?: string | undefined };
type Family = { userId: string; sessionVersion: number; familyId: string; familyExpiresAt: Date };
type IssuedRefresh = { token: string; expiresAt: Date };
type RotatedSession = { userId: string; sessionVersion: number; refresh: IssuedRefresh };

const createSessionService = ({ audit, now = () => new Date() }: SessionServiceDeps) => {
  const mint = async (
    { userId, sessionVersion, familyId, familyExpiresAt }: Family,
    at: Date,
  ): Promise<IssuedRefresh> => {
    const token = generateToken();
    // Sliding 7 days, but never past the family cap.
    const expiresAt = new Date(Math.min(at.getTime() + REFRESH_TOKEN_TTL_MS, familyExpiresAt.getTime()));
    await RefreshToken.create({ userId, sessionVersion, tokenHash: hashToken(token), familyId, expiresAt, familyExpiresAt });
    return { token, expiresAt };
  };

  // Login: starts a new family.
  const issue = (userId: string, sessionVersion: number): Promise<IssuedRefresh> => {
    const at = now();
    const familyExpiresAt = new Date(at.getTime() + SESSION_FAMILY_MAX_MS);
    return mint({ userId, sessionVersion, familyId: generateToken(16), familyExpiresAt }, at);
  };

  // Deleted, not just marked: a rotation in flight notices that its row is gone and drops the new token.
  const revokeFamily = async (familyId: string): Promise<number> =>
    (await RefreshToken.deleteMany({ familyId })).deletedCount;

  // The revocation IS the claim: filtering on `revokedAt: null` makes check-and-write one atomic operation,
  // so two simultaneous requests with the same token can never both rotate.
  const rotate = async (rawToken: string, meta: SessionMeta): Promise<RotatedSession | null> => {
    const at = now();
    const tokenHash = hashToken(rawToken);
    const claimed = await RefreshToken.findOneAndUpdate(
      // A session stored before the version was kept cannot be checked: it asks for a new login.
      { tokenHash, revokedAt: null, expiresAt: { $gt: at }, sessionVersion: { $exists: true } },
      { $set: { revokedAt: at } },
      { returnDocument: 'after' },
    );

    if (!claimed) {
      // Unknown or expired tokens are typos and stale cookies, not attacks. Only a token that was already
      // spent while its family still exists means somebody replayed it.
      const spent = await RefreshToken.findOne({ tokenHash, revokedAt: { $ne: null } });
      if (spent) {
        if ((await revokeFamily(spent.familyId)) > 0) {
          await audit.record({
            actorType: 'system',
            action: 'auth.refresh_reuse_detected',
            module: 'auth',
            targetId: String(spent.userId),
            ip: meta.ip,
          });
        }
      }
      return null;
    }

    const userId = String(claimed.userId);
    const { sessionVersion, familyId, familyExpiresAt } = claimed;
    const refresh = await mint({ userId, sessionVersion, familyId, familyExpiresAt }, at);
    const kept = await RefreshToken.updateOne({ _id: claimed._id }, { $set: { replacedByHash: hashToken(refresh.token) } });
    if (kept.matchedCount === 0) {
      await revokeFamily(familyId);
      return null;
    }
    return { userId, sessionVersion, refresh };
  };

  // Logout: revokes the whole family of the presented token. Unknown tokens are ignored.
  const revokeFamilyOf = async (rawToken: string): Promise<void> => {
    const token = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
    if (token) await revokeFamily(token.familyId);
  };

  // Used after reset-password and reset-2fa.
  const revokeAll = async (userId: string): Promise<void> => {
    await RefreshToken.deleteMany({ userId });
  };

  return { issue, rotate, revokeFamilyOf, revokeAll };
};

type SessionService = ReturnType<typeof createSessionService>;

export { createSessionService };
export type { IssuedRefresh, RotatedSession, SessionMeta, SessionService };
