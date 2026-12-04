import type { SettingsDto } from '@app/shared';
import { Settings } from '../models/Settings';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';
import { SINGLETON, toSettingsDto, upsertSettings } from './settingsStore';

type SettingsServiceDeps = { audit: Pick<AuditService, 'record'> };
type SettingsPatch = Partial<Omit<SettingsDto, 'logo'>>;

const createSettingsService = ({ audit }: SettingsServiceDeps) => {
  const get = async (): Promise<SettingsDto> => toSettingsDto(await upsertSettings({ $setOnInsert: SINGLETON }));

  const update = async (patch: SettingsPatch, actor: Actor): Promise<SettingsDto> => {
    const doc = await upsertSettings({ $set: patch });
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'settings.updated',
      module: 'settings',
      ip: actor.ip,
      after: { fields: Object.keys(patch) },
    });
    return toSettingsDto(doc);
  };

  // Read-only on purpose: public pages must never write to the database.
  const getPublicBranding = async (): Promise<{ clinicName: string }> => {
    const doc = await Settings.findOne(SINGLETON).select('clinicName').lean();
    return { clinicName: doc?.clinicName ?? '' };
  };

  return { get, update, getPublicBranding };
};

type SettingsService = ReturnType<typeof createSettingsService>;

export { createSettingsService };
export type { SettingsPatch, SettingsService };
