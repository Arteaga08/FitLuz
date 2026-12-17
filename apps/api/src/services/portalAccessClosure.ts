import type { PortalEndReason } from '@app/shared';
import { PatientAccess } from '../models/PatientAccess';
import type { AuditService } from './auditService';
import type { PortalAccessRules } from './portalAccessRules';
import type { PortalSessionService } from './portalSessionService';

type PortalAccessClosureDeps = {
  rules: Pick<PortalAccessRules, 'expiryFor'>;
  sessions: Pick<PortalSessionService, 'purgeForPatient'>;
  audit: Pick<AuditService, 'record'>;
  now?: () => Date;
};

// A locked or revoked access is already dead: only these two can still come back.
const OPEN_STATUSES: Array<'invited' | 'active'> = ['invited', 'active'];

// Closing is permanent: the link, the PIN, the browsers and the sessions go, and only a new invitation opens the door again.
const createPortalAccessClosure = ({ rules, sessions, audit, now = () => new Date() }: PortalAccessClosureDeps) => {
  // With a generation, a newer invitation than the one that was evaluated is left untouched.
  const close = async (patientId: string, reason: PortalEndReason, generation?: number): Promise<void> => {
    const result = await PatientAccess.updateOne(
      { patientId, status: { $in: OPEN_STATUSES }, ...(generation === undefined ? {} : { generation }) },
      {
        $set: { status: 'ended', endReason: reason },
        $unset: { invitationHash: 1, invitationExpiresAt: 1, pinHash: 1, devices: 1 },
        $inc: { generation: 1 },
      },
    );
    if (result.modifiedCount === 0) return;
    await sessions.purgeForPatient(patientId);
    await audit.record({ actorType: 'system', action: 'portal_access.ended', module: 'portal', targetId: patientId, after: { reason } });
  };

  // Called before an appointment moves or goes away: the agenda is the only thing that could revive an expired access.
  const sealIfExpired = async (patientId: string): Promise<void> => {
    const access = await PatientAccess.findOne({ patientId, status: { $in: OPEN_STATUSES } }).lean();
    if (!access) return;
    if ((await rules.expiryFor(patientId, access.issuedAt)) <= now()) await close(patientId, 'expired', access.generation);
  };

  // A new privacy notice leaves every consent outdated.
  const closeAll = async (reason: PortalEndReason): Promise<void> => {
    const open = await PatientAccess.find({ status: { $in: OPEN_STATUSES } }).select('patientId').lean();
    await Promise.all(open.map((access) => close(access.patientId.toString(), reason)));
  };

  return { close, sealIfExpired, closeAll };
};

type PortalAccessClosure = ReturnType<typeof createPortalAccessClosure>;

export { createPortalAccessClosure };
export type { PortalAccessClosure };
