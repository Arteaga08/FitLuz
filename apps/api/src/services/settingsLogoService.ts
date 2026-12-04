import type { SettingsDto } from '@app/shared';
import type { Logger } from '../config/logger';
import type { StoragePort } from '../integrations/storage/storagePort';
import { Settings } from '../models/Settings';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { createImageSwapper } from './imageSwapper';
import { SINGLETON, toSettingsDto, upsertSettings } from './settingsStore';
import type { SettingsDoc } from './settingsStore';

type SettingsLogoServiceDeps = {
  storage: StoragePort;
  audit: Pick<AuditService, 'record'>;
  logger: Pick<Logger, 'warn'>;
};

// Kept apart from settingsService so uploading files and editing text settings do not grow into one big file.
const createSettingsLogoService = ({ storage, audit, logger }: SettingsLogoServiceDeps) => {
  const swapper = createImageSwapper({ storage, logger });

  // Only the action: neither the url nor the storage id goes into the audit log.
  const record = (actor: Actor, action: string): Promise<void> =>
    audit.record({ actorType: 'user', actorId: actor.actorId, action: `settings.${action}`, module: 'settings', ip: actor.ip });

  // The storage id is select:false, so it is asked for explicitly. There may be no settings document yet.
  const findCurrent = (): Promise<SettingsDoc | null> => Settings.findOne(SINGLETON).select('+logoPublicId');

  const setLogo = async (file: { buffer: Buffer }, actor: Actor): Promise<SettingsDto> => {
    const current = await findCurrent();
    let saved: SettingsDoc | undefined;
    await swapper.replace({
      folder: 'branding',
      buffer: file.buffer,
      previousPublicId: current?.logoPublicId ?? undefined,
      save: async (image) => {
        saved = await upsertSettings({ $set: { logo: image.url, logoPublicId: image.publicId } });
      },
    });
    await record(actor, 'logo_updated');
    return toSettingsDto(saved ?? (await upsertSettings({ $setOnInsert: SINGLETON })));
  };

  // Idempotent: with no logo it is a success and records nothing.
  const removeLogo = async (actor: Actor): Promise<SettingsDto> => {
    const current = await findCurrent();
    if (!current?.logo && !current?.logoPublicId) return toSettingsDto(await upsertSettings({ $setOnInsert: SINGLETON }));
    const cleared = await upsertSettings({ $set: { logo: null, logoPublicId: null } });
    if (current.logoPublicId) await swapper.discard(current.logoPublicId);
    await record(actor, 'logo_removed');
    return toSettingsDto(cleared);
  };

  return { setLogo, removeLogo };
};

type SettingsLogoService = ReturnType<typeof createSettingsLogoService>;

export { createSettingsLogoService };
export type { SettingsLogoService };
