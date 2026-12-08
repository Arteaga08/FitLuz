import { Types } from 'mongoose';
import { CalendarEvent } from '../models/CalendarEvent';
import { Patient } from '../models/Patient';
import { computeAccessExpiry, nextAppointmentFloor } from '../utils/portalAccessWindow';
import { deriveConsentStatus } from '../utils/consentStatus';
import { acceptedConsent } from './patientMapper';
import type { PatientLike } from './patientMapper';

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

  // Null when the access is cut, whatever the reason.
  const evaluate = async (access: { patientId: Types.ObjectId; issuedAt: Date }) => {
    const patientId = access.patientId.toString();
    const patient = await findPatient(patientId);
    if (!patient || patient.status !== 'active' || !(await hasCurrentConsent(patient))) return null;
    const accessExpiresAt = await expiryFor(patientId, access.issuedAt);
    if (accessExpiresAt <= now()) return null;
    return { patientId, firstName: patient.firstName, accessExpiresAt };
  };

  return { findPatient, hasCurrentConsent, expiryFor, evaluate };
};

type PortalAccessRules = ReturnType<typeof createPortalAccessRules>;

export { createPortalAccessRules };
export type { PortalAccessRules };
