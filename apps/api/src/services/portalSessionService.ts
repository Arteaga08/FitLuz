import { PORTAL_REFRESH_TTL_MS } from '../config/portal';
import { PortalSession } from '../models/PortalSession';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { IssuedRefresh } from './sessionService';

type PortalSessionDeps = { now?: () => Date };
type RotatedPortalSession = { patientId: string; generation: number; refresh: IssuedRefresh };

const createPortalSessionService = ({ now = () => new Date() }: PortalSessionDeps = {}) => {
  const mint = async (patientId: string, generation: number, familyId: string): Promise<IssuedRefresh> => {
    const token = generateToken();
    const expiresAt = new Date(now().getTime() + PORTAL_REFRESH_TTL_MS);
    await PortalSession.create({ patientId, generation, tokenHash: hashToken(token), familyId, expiresAt });
    return { token, expiresAt };
  };

  const issue = (patientId: string, generation: number): Promise<IssuedRefresh> =>
    mint(patientId, generation, generateToken(16));

  const revokeFamily = async (familyId: string): Promise<void> => {
    await PortalSession.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: now() } });
  };

  // Same rule as the owner's sessions: revoking is the claim, and a spent token coming back kills its family.
  const rotate = async (rawToken: string): Promise<RotatedPortalSession | null> => {
    const at = now();
    const tokenHash = hashToken(rawToken);
    const claimed = await PortalSession.findOneAndUpdate(
      { tokenHash, revokedAt: null, expiresAt: { $gt: at } },
      { $set: { revokedAt: at } },
      { returnDocument: 'after' },
    );
    if (!claimed) {
      const spent = await PortalSession.findOne({ tokenHash, revokedAt: { $ne: null } });
      if (spent) await revokeFamily(spent.familyId);
      return null;
    }
    const patientId = claimed.patientId.toString();
    const refresh = await mint(patientId, claimed.generation, claimed.familyId);
    await PortalSession.updateOne({ _id: claimed._id }, { $set: { replacedByHash: hashToken(refresh.token) } });
    return { patientId, generation: claimed.generation, refresh };
  };

  const revokeFamilyOf = async (rawToken: string): Promise<void> => {
    const session = await PortalSession.findOne({ tokenHash: hashToken(rawToken) });
    if (session) await revokeFamily(session.familyId);
  };

  const purgeForPatient = async (patientId: string): Promise<void> => {
    await PortalSession.deleteMany({ patientId });
  };

  return { issue, rotate, revokeFamilyOf, purgeForPatient };
};

type PortalSessionService = ReturnType<typeof createPortalSessionService>;

export { createPortalSessionService };
export type { PortalSessionService, RotatedPortalSession };
