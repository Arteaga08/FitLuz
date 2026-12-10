import type { ConsentDto, ConsentLinkDto, PublicNoticeView } from '@app/shared';
import { Types } from 'mongoose';
import { CONSENT_TOKEN_PATTERN, CONSENT_TOKEN_TTL_MS, USER_AGENT_MAX_LENGTH } from '../config/patients';
import { Consent } from '../models/Consent';
import { ConsentToken } from '../models/ConsentToken';
import { Patient } from '../models/Patient';
import { AppError } from '../utils/AppError';
import type { Actor } from '../utils/requestActor';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { AuditService } from './auditService';
import type { PrivacyNoticeService } from './privacyNoticeService';

type ConsentServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  notices: Pick<PrivacyNoticeService, 'getCurrent' | 'publish'>;
  getClinicName: () => Promise<string>;
  clientUrl: string;
  // Published when a link is asked for and there is no notice yet. Never set in production.
  provisionalNotice?: string | undefined;
};

type AcceptInput = { noticeVersion: number; ip?: string | undefined; userAgent?: string | undefined };

// One answer for a malformed, unknown, expired or used token: nothing to enumerate.
const INVALID_LINK_MESSAGE = 'Este enlace no es válido o ya venció.';
const PATIENT_NOT_FOUND_MESSAGE = 'No encontramos a ese paciente.';
const NO_NOTICE_MESSAGE = 'Publica el aviso de privacidad antes de generar enlaces.';
const NO_PUBLIC_NOTICE_MESSAGE = 'Todavía no hay un aviso de privacidad publicado.';
const NOTICE_CHANGED_MESSAGE = 'El aviso cambió. Recarga la página para leer la versión vigente.';

const createConsentService = ({ audit, notices, getClinicName, clientUrl, provisionalNotice }: ConsentServiceDeps) => {
  const baseUrl = clientUrl.replace(/\/+$/, '');

  const requirePatient = async (patientId: string): Promise<void> => {
    if (!Types.ObjectId.isValid(patientId) || !(await Patient.exists({ _id: patientId }))) {
      throw new AppError(PATIENT_NOT_FOUND_MESSAGE, 404);
    }
  };

  // Hashes only a well-formed token, and only reads: viewing a link never consumes it.
  const requireValidToken = async (token: string): Promise<string> => {
    if (!CONSENT_TOKEN_PATTERN.test(token)) throw new AppError(INVALID_LINK_MESSAGE, 404);
    const tokenHash = hashToken(token);
    if (!(await ConsentToken.exists({ tokenHash, expiresAt: { $gt: new Date() } }))) {
      throw new AppError(INVALID_LINK_MESSAGE, 404);
    }
    return tokenHash;
  };

  // Keeps the token collection inside this service: patientService calls it through its onRemoved hook.
  const purgeLink = async (patientId: string): Promise<void> => {
    await ConsentToken.deleteMany({ patientId });
  };

  const createLink = async (patientId: string, actor: Actor): Promise<ConsentLinkDto> => {
    await requirePatient(patientId);
    if (!(await notices.getCurrent())) {
      if (!provisionalNotice) throw new AppError(NO_NOTICE_MESSAGE, 409);
      await notices.publish(provisionalNotice, actor);
    }
    const token = generateToken(32);
    const expiresAt = new Date(Date.now() + CONSENT_TOKEN_TTL_MS);
    // Upsert by patient: the previous link, if any, stops working the moment this one exists.
    await ConsentToken.findOneAndUpdate({ patientId }, { $set: { tokenHash: hashToken(token), expiresAt } }, { upsert: true });
    // The patient may have been deleted (and its links purged) between the first check and the upsert: no orphan links.
    if (!(await Patient.exists({ _id: patientId }))) {
      await purgeLink(patientId);
      throw new AppError(PATIENT_NOT_FOUND_MESSAGE, 404);
    }
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'consent.link_generated',
      module: 'consent',
      targetId: patientId,
      ip: actor.ip,
    });
    return { url: `${baseUrl}/consentimiento/${token}`, expiresAt: expiresAt.toISOString() };
  };

  const getPublicNotice = async (): Promise<PublicNoticeView> => {
    const notice = await notices.getCurrent();
    if (!notice) throw new AppError(NO_PUBLIC_NOTICE_MESSAGE, 404);
    return {
      clinicName: await getClinicName(),
      notice: { version: notice.version, text: notice.text, publishedAt: notice.publishedAt },
    };
  };

  const preview = async (token: string): Promise<PublicNoticeView> => {
    await requireValidToken(token);
    return getPublicNotice().catch(() => {
      throw new AppError(INVALID_LINK_MESSAGE, 404);
    });
  };

  const accept = async (token: string, input: AcceptInput): Promise<{ acceptedAt: string }> => {
    const tokenHash = await requireValidToken(token);
    const notice = await notices.getCurrent();
    if (!notice) throw new AppError(INVALID_LINK_MESSAGE, 404);
    if (input.noticeVersion !== notice.version) throw new AppError(NOTICE_CHANGED_MESSAGE, 409);

    // Atomic claim: of two simultaneous requests only one gets the document, so a link works once.
    const claimed = await ConsentToken.findOneAndDelete({ tokenHash, expiresAt: { $gt: new Date() } });
    if (!claimed) throw new AppError(INVALID_LINK_MESSAGE, 404);

    // No transactions (standalone mongod): each failure point is handled explicitly.
    const acceptedAt = new Date();
    try {
      await Consent.create({
        patientId: claimed.patientId,
        noticeVersion: notice.version,
        noticeHash: notice.hash,
        acceptedAt,
        ip: input.ip,
        userAgent: input.userAgent?.slice(0, USER_AGENT_MAX_LENGTH),
      });
    } catch (error) {
      // No evidence was stored: give the same link back (without overwriting a newer one) so a retry works.
      await ConsentToken.updateOne(
        { patientId: claimed.patientId },
        { $setOnInsert: { tokenHash: claimed.tokenHash, expiresAt: claimed.expiresAt } },
        { upsert: true },
      ).catch(() => undefined);
      throw error;
    }
    // Only moves forward: a slow acceptance of an older version never overwrites a newer one.
    const markAccepted = () =>
      Patient.updateOne(
        {
          _id: claimed.patientId,
          $or: [{ 'consent.noticeVersion': { $exists: false } }, { 'consent.noticeVersion': { $lt: notice.version } }],
        },
        { $set: { consent: { noticeVersion: notice.version, acceptedAt } } },
      );
    // The evidence already exists: retry once. If it still fails, the status can be repaired from the Consent records.
    const result = await markAccepted().catch(() => markAccepted());
    if (result.matchedCount === 0 && !(await Patient.exists({ _id: claimed.patientId }))) {
      // The patient was deleted after the claim. The Consent record stays as evidence.
      throw new AppError(INVALID_LINK_MESSAGE, 404);
    }
    await audit.record({
      actorType: 'system',
      action: 'consent.accepted',
      module: 'consent',
      targetId: claimed.patientId.toString(),
      ip: input.ip,
      after: { noticeVersion: notice.version },
    });
    return { acceptedAt: acceptedAt.toISOString() };
  };

  const listConsents = async (patientId: string): Promise<ConsentDto[]> => {
    await requirePatient(patientId);
    const docs = await Consent.find({ patientId }).sort({ acceptedAt: -1 }).lean();
    return docs.map((doc) => ({
      noticeVersion: doc.noticeVersion,
      noticeHash: doc.noticeHash,
      acceptedAt: doc.acceptedAt.toISOString(),
      ip: doc.ip ?? null,
      userAgent: doc.userAgent ?? null,
    }));
  };

  return { createLink, purgeLink, getPublicNotice, preview, accept, listConsents };
};

type ConsentService = ReturnType<typeof createConsentService>;

export { createConsentService };
export type { AcceptInput, ConsentService };
