import type { SettingsDto } from '@app/shared';
import { Settings } from '../models/Settings';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import type { Actor } from '../utils/requestActor';
import type { AuditService } from './auditService';

type SettingsServiceDeps = { audit: Pick<AuditService, 'record'> };
type SettingsPatch = Partial<Omit<SettingsDto, 'logo'>>;

const SINGLETON = { key: 'main' };
const UPSERT = { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true } as const;

const toDto = (doc: InstanceType<typeof Settings>): SettingsDto => ({
  practitionerName: doc.practitionerName,
  clinicName: doc.clinicName,
  primaryColor: doc.primaryColor ?? null,
  defaultFeeCents: doc.defaultFeeCents,
  waMessageTemplate: doc.waMessageTemplate,
  logo: doc.logo ?? null,
});

const createSettingsService = ({ audit }: SettingsServiceDeps) => {
  // Two first requests can race on the unique key: the loser just reads what the winner created.
  const upsert = async (update: Record<string, unknown>): Promise<InstanceType<typeof Settings>> => {
    try {
      const doc = await Settings.findOneAndUpdate(SINGLETON, update, UPSERT);
      if (doc) return doc;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
    const existing = await Settings.findOne(SINGLETON);
    if (!existing) throw new Error('Settings singleton could not be created');
    return existing;
  };

  const get = async (): Promise<SettingsDto> => toDto(await upsert({ $setOnInsert: SINGLETON }));

  const update = async (patch: SettingsPatch, actor: Actor): Promise<SettingsDto> => {
    const doc = await upsert({ $set: patch });
    await audit.record({
      actorType: 'user',
      actorId: actor.actorId,
      action: 'settings.updated',
      module: 'settings',
      ip: actor.ip,
      after: { fields: Object.keys(patch) },
    });
    return toDto(doc);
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
