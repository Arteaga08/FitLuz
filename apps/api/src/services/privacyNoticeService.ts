import type { PrivacyNoticeDto, PrivacyNoticeListItem } from '@app/shared';
import { PrivacyNotice } from '../models/PrivacyNotice';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import { hashToken as sha256Hex } from '../utils/tokenHash';
import type { AuditService } from './auditService';
import type { PortalAccessClosure } from './portalAccessClosure';

type PrivacyNoticeServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  portalAccess?: Pick<PortalAccessClosure, 'closeAll'> | undefined;
};
type NoticeDoc = { version: number; text: string; hash: string; publishedAt: Date };

const SAME_TEXT_MESSAGE = 'Ese texto ya es el aviso vigente.';
const RACE_MESSAGE = 'Se publicó otra versión al mismo tiempo. Revisa el aviso vigente e intenta de nuevo.';

const toDto = (doc: NoticeDoc): PrivacyNoticeDto => ({
  version: doc.version,
  text: doc.text,
  hash: doc.hash,
  publishedAt: doc.publishedAt.toISOString(),
});

const createPrivacyNoticeService = ({ audit, portalAccess }: PrivacyNoticeServiceDeps) => {
  const latest = (): Promise<NoticeDoc | null> => PrivacyNotice.findOne().sort({ version: -1 }).lean();

  const getCurrent = async (): Promise<PrivacyNoticeDto | null> => {
    const doc = await latest();
    return doc ? toDto(doc) : null;
  };

  const currentVersion = async (): Promise<number | null> => (await latest())?.version ?? null;

  const list = async (): Promise<PrivacyNoticeListItem[]> => {
    const docs = await PrivacyNotice.find().sort({ version: -1 }).select('version hash publishedAt').lean();
    return docs.map((doc) => ({ version: doc.version, hash: doc.hash, publishedAt: doc.publishedAt.toISOString() }));
  };

  // Always publishes version n+1: published versions are immutable, a correction is a new version.
  const publish = async (text: string, actor: Actor): Promise<PrivacyNoticeDto> => {
    const hash = sha256Hex(text);
    const current = await latest();
    if (current?.hash === hash) throw new AppError(SAME_TEXT_MESSAGE, 409);
    try {
      const created = await PrivacyNotice.create({
        version: (current?.version ?? 0) + 1,
        text,
        hash,
        publishedAt: new Date(),
      });
      await audit.record({
        actorType: 'user',
        actorId: actor.actorId,
        action: 'privacy_notice.published',
        module: 'privacy',
        targetId: String(created.version),
        ip: actor.ip,
        after: { version: created.version },
      });
      await portalAccess?.closeAll('consent');
      return toDto(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new AppError(RACE_MESSAGE, 409);
      throw error;
    }
  };

  return { getCurrent, currentVersion, list, publish };
};

type PrivacyNoticeService = ReturnType<typeof createPrivacyNoticeService>;

export { createPrivacyNoticeService };
export type { PrivacyNoticeService };
