import type { TelegramLinkDto, TelegramStatusDto } from '@app/shared';
import type { TelegramCredentials } from '../config/env';
import { TELEGRAM_LINK_TTL_MS, TELEGRAM_TOKEN_PATTERN } from '../config/reminders';
import { TelegramLink } from '../models/TelegramLink';
import { TelegramLinkToken } from '../models/TelegramLinkToken';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import { generateToken, hashToken } from '../utils/tokenHash';
import type { AuditService } from './auditService';

type TelegramLinkServiceDeps = {
  audit: Pick<AuditService, 'record'>;
  telegram: TelegramCredentials | null;
  now?: () => Date;
};
type UnlinkReason = 'user' | 'chat' | 'blocked';

const SINGLETON = { key: 'main' };
const NOT_CONFIGURED_MESSAGE = 'Los avisos por Telegram no están configurados todavía.';

const createTelegramLinkService = ({ audit, telegram, now = () => new Date() }: TelegramLinkServiceDeps) => {
  // Never the chat id, the token or its hash.
  const record = (action: string, actor?: Actor, after?: unknown): Promise<void> =>
    audit.record({
      ...(actor ? { actorType: 'user' as const, actorId: actor.actorId, ip: actor.ip } : { actorType: 'system' as const }),
      action: `telegram.${action}`,
      module: 'telegram',
      after,
    });

  const status = async (): Promise<TelegramStatusDto> => {
    const link = await TelegramLink.findOne(SINGLETON).lean();
    return { configured: telegram !== null, linked: link !== null, linkedAt: link?.linkedAt.toISOString() ?? null };
  };

  const createLink = async (actor: Actor): Promise<TelegramLinkDto> => {
    if (!telegram) throw new AppError(NOT_CONFIGURED_MESSAGE, 409);
    const token = generateToken(32);
    const expiresAt = new Date(now().getTime() + TELEGRAM_LINK_TTL_MS);
    // Upsert of the singleton: the previous link stops working the moment this one exists.
    await TelegramLinkToken.findOneAndUpdate(SINGLETON, { $set: { tokenHash: hashToken(token), expiresAt } }, { upsert: true });
    await record('link_generated', actor);
    return { url: `https://t.me/${telegram.botUsername}?start=${token}`, expiresAt: expiresAt.toISOString() };
  };

  // Deleting the token is what claims it, so two simultaneous uses cannot both win.
  const consume = async (token: string, chatId: string): Promise<boolean> => {
    if (!TELEGRAM_TOKEN_PATTERN.test(token)) return false;
    const claimed = await TelegramLinkToken.findOneAndDelete({ tokenHash: hashToken(token), expiresAt: { $gt: now() } });
    if (!claimed) return false;
    try {
      // Matches only this same chat. With another one linked the upsert hits the unique key: a link never
      // takes the notices away from the current chat, it has to be unlinked first.
      await TelegramLink.findOneAndUpdate({ ...SINGLETON, chatId }, { $set: { linkedAt: now() } }, { upsert: true });
    } catch (error) {
      if (isDuplicateKeyError(error)) return false;
      throw error;
    }
    await record('linked');
    return true;
  };

  // With a chatId only that chat is removed: she may have linked another one in the meantime.
  const unlink = async (by: UnlinkReason, { actor, chatId }: { actor?: Actor; chatId?: string } = {}): Promise<void> => {
    // The token goes first so nobody can use it in between. A blocked old chat keeps it: it may be for the new one.
    if (by !== 'blocked') await TelegramLinkToken.deleteOne(SINGLETON);
    const { deletedCount } = await TelegramLink.deleteOne({ ...SINGLETON, ...(chatId ? { chatId } : {}) });
    if (deletedCount > 0) await record('unlinked', actor, { by });
  };

  const getChatId = async (): Promise<string | null> =>
    (await TelegramLink.findOne(SINGLETON).select('+chatId').lean())?.chatId ?? null;

  return { status, createLink, consume, unlink, getChatId };
};

type TelegramLinkService = ReturnType<typeof createTelegramLinkService>;

export { createTelegramLinkService };
export type { TelegramLinkService };
