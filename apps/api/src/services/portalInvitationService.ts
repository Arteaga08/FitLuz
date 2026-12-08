import type { PortalAccessDto, PortalInvitationDto } from '@app/shared';
import { PORTAL_INVITATION_TTL_MS } from '../config/portal';
import { PatientAccess } from '../models/PatientAccess';
import { AppError } from '../utils/AppError';
import type { Actor } from '../utils/requestActor';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { AuditService } from './auditService';
import type { PortalAccessRules } from './portalAccessRules';
import type { PortalSessionService } from './portalSessionService';

type PortalInvitationDeps = {
  rules: Pick<PortalAccessRules, 'findPatient' | 'hasCurrentConsent' | 'noticeVersion' | 'expiryFor'>;
  sessions: Pick<PortalSessionService, 'purgeForPatient'>;
  audit: Pick<AuditService, 'record'>;
  clientUrl: string;
  now?: () => Date;
};

const PATIENT_NOT_FOUND_MESSAGE = 'No encontramos a ese paciente.';
const INACTIVE_MESSAGE = 'Reactiva a este paciente para darle acceso.';
const NO_CONSENT_MESSAGE = 'Falta que el paciente acepte el aviso de privacidad vigente.';

// Her side of the patient access: invite, revoke and check.
const createPortalInvitationService = ({ rules, sessions, audit, clientUrl, now = () => new Date() }: PortalInvitationDeps) => {
  const baseUrl = clientUrl.replace(/\/+$/, '');

  const record = (actor: Actor, action: 'invited' | 'revoked', patientId: string): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `portal_access.${action}`, module: 'portal', targetId: patientId, ip: actor.ip });

  const requirePatient = async (patientId: string) => {
    const patient = await rules.findPatient(patientId);
    if (!patient) throw new AppError(PATIENT_NOT_FOUND_MESSAGE, 404);
    return patient;
  };

  const purgeForPatient = async (patientId: string): Promise<void> => {
    await Promise.all([PatientAccess.deleteMany({ patientId }), sessions.purgeForPatient(patientId)]);
  };

  // Each invitation replaces the previous one together with its PIN, phone and sessions.
  const invite = async (patientId: string, actor: Actor): Promise<PortalInvitationDto> => {
    const patient = await requirePatient(patientId);
    if (patient.status !== 'active') throw new AppError(INACTIVE_MESSAGE, 409);
    // Read before the check: a notice published in between leaves this access behind, never ahead.
    const noticeVersion = await rules.noticeVersion();
    if (!(await rules.hasCurrentConsent(patient))) throw new AppError(NO_CONSENT_MESSAGE, 409);
    const token = generateToken(32);
    const issuedAt = now();
    const expiresAt = new Date(issuedAt.getTime() + PORTAL_INVITATION_TTL_MS);
    await PatientAccess.updateOne(
      { patientId },
      {
        $set: { status: 'invited', invitationHash: hashToken(token), invitationExpiresAt: expiresAt, issuedAt, noticeVersion, failedPinAttempts: 0 },
        $unset: { pinHash: 1, deviceHash: 1, lastLoginAt: 1, endReason: 1 },
        $inc: { generation: 1 },
      },
      { upsert: true },
    );
    await sessions.purgeForPatient(patientId);
    // The patient may have been deleted while we were writing: do not leave an orphan access.
    if (!(await rules.findPatient(patientId))) {
      await purgeForPatient(patientId);
      throw new AppError(PATIENT_NOT_FOUND_MESSAGE, 404);
    }
    await record(actor, 'invited', patientId);
    return { url: `${baseUrl}/mi-libreta/invitacion/${token}`, expiresAt: expiresAt.toISOString() };
  };

  const getStatus = async (patientId: string): Promise<PortalAccessDto> => {
    await requirePatient(patientId);
    const access = await PatientAccess.findOne({ patientId }).lean();
    if (!access) {
      return { status: 'none', endReason: null, isExpired: false, invitationExpiresAt: null, accessExpiresAt: null, lastLoginAt: null };
    }
    const closed = access.status === 'revoked' || access.status === 'ended';
    const accessExpiresAt = closed ? null : await rules.expiryFor(patientId, access.issuedAt);
    const invitationExpiresAt = access.status === 'invited' ? (access.invitationExpiresAt ?? null) : null;
    const at = now();
    return {
      status: access.status,
      endReason: access.endReason ?? null,
      isExpired: [accessExpiresAt, invitationExpiresAt].some((end) => end !== null && end <= at),
      invitationExpiresAt: invitationExpiresAt?.toISOString() ?? null,
      accessExpiresAt: accessExpiresAt?.toISOString() ?? null,
      lastLoginAt: access.lastLoginAt?.toISOString() ?? null,
    };
  };

  const revoke = async (patientId: string, actor: Actor): Promise<void> => {
    await requirePatient(patientId);
    const result = await PatientAccess.updateOne(
      { patientId },
      {
        $set: { status: 'revoked' },
        $unset: { invitationHash: 1, invitationExpiresAt: 1, pinHash: 1, deviceHash: 1, endReason: 1 },
        $inc: { generation: 1 },
      },
    );
    await sessions.purgeForPatient(patientId);
    if (result.modifiedCount > 0) await record(actor, 'revoked', patientId);
  };

  return { invite, getStatus, revoke, purgeForPatient };
};

type PortalInvitationService = ReturnType<typeof createPortalInvitationService>;

export { createPortalInvitationService };
export type { PortalInvitationService };
