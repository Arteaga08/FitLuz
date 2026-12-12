import type { SettingsDto } from '@app/shared';
import { DEFAULT_THEME } from '../config/theme';
import { Settings } from '../models/Settings';
import { isDuplicateKeyError } from '../utils/mongoErrors';

type SettingsDoc = InstanceType<typeof Settings>;

const SINGLETON = { key: 'main' };
const UPSERT = { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true } as const;

// The storage id of the logo is deliberately not part of the DTO.
const toSettingsDto = (doc: SettingsDoc): SettingsDto => ({
  practitionerName: doc.practitionerName,
  clinicName: doc.clinicName,
  primaryColor: doc.primaryColor ?? null,
  defaultFeeCents: doc.defaultFeeCents,
  waMessageTemplate: doc.waMessageTemplate,
  dailyDigestHour: doc.dailyDigestHour,
  appointmentLeadMinutes: doc.appointmentLeadMinutes,
  logo: doc.logo ?? null,
  // Documents written before the theme existed do not have it, and lean reads skip schema defaults.
  theme: doc.theme ?? DEFAULT_THEME,
});

// Two first requests can race on the unique key: the loser just reads what the winner created.
const upsertSettings = async (update: Record<string, unknown>): Promise<SettingsDoc> => {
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

export { SINGLETON, toSettingsDto, upsertSettings };
export type { SettingsDoc };
