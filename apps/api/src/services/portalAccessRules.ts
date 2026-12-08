import type { PortalEndReason } from '@app/shared';
import { Types } from 'mongoose';
import { CalendarEvent } from '../models/CalendarEvent';
import { Patient } from '../models/Patient';
import { computeAccessExpiry, nextAppointmentFloor } from '../utils/portalAccessWindow';
import { deriveConsentStatus } from '../utils/consentStatus';
import { acceptedConsent } from './patientMapper';
import type { PatientLike } from './patientMapper';

type PortalIdentity = { patientId: string; firstName: string; accessExpiresAt: Date };
type AccessEvaluation = { allowed: PortalIdentity } | { allowed: null; reason: PortalEndReason | null };

type PortalAccessRulesDeps = {
  currentNoticeVersion: () => Promise<number | null>;
  now?: () => Date;
};

// What decides whether a patient may be inside right now. Read on every request, never cached:
// deactivating, deleting, a new privacy notice or a change in the agenda take effect at once.
const createPortalAccessRules = ({ currentNoticeVersion, now = () => new Date() }: PortalAccessRulesDeps) => {
  const findPatient = async (patientId: string) =>
    Types.ObjectId.isValid(patientId)
      ? Patient.findById(patientId).select('firstName status consent').lean()
      : null;

  const hasCurrentConsent = async (patient: Pick<PatientLike, 'consent'>): Promise<boolean> =>
    deriveConsentStatus(acceptedConsent(patient), await currentNoticeVersion()) === 'accepted';

  // 0 while no notice was ever published.
  const noticeVersion = async (): Promise<number> => (await currentNoticeVersion()) ?? 0;

  const expiryFor = async (patientId: string, issuedAt: Date): Promise<Date> => {
    const next = await CalendarEvent.findOne({
      patientId,
      kind: 'appointment',
      status: { $ne: 'cancelled' },
      startAt: { $gte: nextAppointmentFloor(issuedAt) },
    })
      .sort({ startAt: 1 })
      .select('startAt')
      .lean();
    return computeAccessExpiry(issuedAt, next?.startAt ?? null);
  };

  // A denial carries the reason that closes the access; null when there is no patient left to close.
  const evaluate = async (access: { patientId: Types.ObjectId; issuedAt: Date; noticeVersion: number }): Promise<AccessEvaluation> => {
    const patientId = access.patientId.toString();
    const patient = await findPatient(patientId);
    if (!patient) return { allowed: null, reason: null };
    if (patient.status !== 'active') return { allowed: null, reason: 'patient_inactive' };
    // Both: the patient's consent is current, and no notice was published since the invitation.
    if (access.noticeVersion < (await noticeVersion()) || !(await hasCurrentConsent(patient))) {
      return { allowed: null, reason: 'consent' };
    }
    const accessExpiresAt = await expiryFor(patientId, access.issuedAt);
    if (accessExpiresAt <= now()) return { allowed: null, reason: 'expired' };
    return { allowed: { patientId, firstName: patient.firstName, accessExpiresAt } };
  };

  return { findPatient, hasCurrentConsent, noticeVersion, expiryFor, evaluate };
};

type PortalAccessRules = ReturnType<typeof createPortalAccessRules>;

export { createPortalAccessRules };
export type { AccessEvaluation, PortalAccessRules, PortalIdentity };
