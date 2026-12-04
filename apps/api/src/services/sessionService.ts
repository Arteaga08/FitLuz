import { REFRESH_TOKEN_TTL_MS, SESSION_FAMILY_MAX_MS } from '../config/auth';
import { RefreshToken } from '../models/RefreshToken';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { AuditService } from './auditService';

type SessionServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

type SessionMeta = { ip?: string | undefined };
type IssuedRefresh = { token: string; expiresAt: Date };
type RotatedSession = { userId: string; refresh: IssuedRefresh };

const createSessionService = ({ audit, now = () => new Date() }: SessionServiceDeps) => {
  const mint = async (userId: string, familyId: string, familyExpiresAt: Date, at: Date): Promise<IssuedRefresh> => {
    const token = generateToken();
    // Sliding 7 days, but never past the family cap.
    const expiresAt = new Date(Math.min(at.getTime() + REFRESH_TOKEN_TTL_MS, familyExpiresAt.getTime()));
    await RefreshToken.create({ userId, tokenHash: hashToken(token), familyId, expiresAt, familyExpiresAt });
    return { token, expiresAt };
  };

  // Login: starts a new family.
  const issue = (userId: string): Promise<IssuedRefresh> => {
    const at = now();
    return mint(userId, generateToken(16), new Date(at.getTime() + SESSION_FAMILY_MAX_MS), at);
  };

  // The revocation IS the claim: filtering on `revokedAt: null` makes check-and-write one atomic operation,
  // so two simultaneous requests with the same token can never both rotate.
  const rotate = async (rawToken: string, meta: SessionMeta): Promise<RotatedSession | null> => {
    const at = now();
    const tokenHash = hashToken(rawToken);
    const claimed = await RefreshToken.findOneAndUpdate(
      { tokenHash, revokedAt: null, expiresAt: { $gt: at } },
      { $set: { revokedAt: at } },
      { returnDocument: 'after' },
    );

    if (!claimed) {
      // Unknown or expired tokens are typos and stale cookies, not attacks. Only a token that was already
      // spent while its family still has live members means somebody replayed it.
      const spent = await RefreshToken.findOne({ tokenHash, revokedAt: { $ne: null } });
      if (spent) {
        const revoked = await RefreshToken.updateMany(
          { familyId: spent.familyId, revokedAt: null },
          { $set: { revokedAt: at } },
        );
        if (revoked.modifiedCount > 0) {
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
    const refresh = await mint(userId, claimed.familyId, claimed.familyExpiresAt, at);
    await RefreshToken.updateOne({ _id: claimed._id }, { $set: { replacedByHash: hashToken(refresh.token) } });
    return { userId, refresh };
  };

  // Logout: revokes the whole family of the presented token. Unknown tokens are ignored.
  const revokeFamilyOf = async (rawToken: string): Promise<void> => {
    const token = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
    if (!token) return;
    await RefreshToken.updateMany({ familyId: token.familyId, revokedAt: null }, { $set: { revokedAt: now() } });
  };

  // Used after reset-password and reset-2fa.
  const revokeAll = async (userId: string): Promise<void> => {
    await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now() } });
  };

  return { issue, rotate, revokeFamilyOf, revokeAll };
};

type SessionService = ReturnType<typeof createSessionService>;

export { createSessionService };
export type { IssuedRefresh, RotatedSession, SessionMeta, SessionService };
