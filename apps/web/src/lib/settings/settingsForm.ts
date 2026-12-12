import type { SettingsDto, ThemeId } from '@app/shared';
import { centsToPesos, pesosToCents } from '@/lib/agenda/eventForm';
import { messages } from '@/lib/messages/es-MX';
import { bodyOfTemplate, templateOfBody, templateTooLong } from './waTemplate';

const NAME_MAX = 120;
const text = messages.settings.problems;

type SettingsFields = {
  practitionerName: string;
  clinicName: string;
  /** Pesos, as she types them. */
  fee: string;
  /** The message after the fixed greeting. */
  waBody: string;
  /** null = the color of the theme. */
  color: string | null;
  theme: ThemeId;
};

type SettingsChanges = Partial<Pick<SettingsDto, 'practitionerName' | 'clinicName' | 'defaultFeeCents' | 'waMessageTemplate' | 'primaryColor' | 'theme' | 'dailyDigestHour' | 'appointmentLeadMinutes'>>;

const fieldsOf = (settings: SettingsDto): SettingsFields => ({
  practitionerName: settings.practitionerName,
  clinicName: settings.clinicName,
  // No fee yet: the field stays empty and shows "0" as a hint.
  fee: settings.defaultFeeCents === 0 ? '' : centsToPesos(settings.defaultFeeCents),
  waBody: bodyOfTemplate(settings.waMessageTemplate),
  color: settings.primaryColor,
  theme: settings.theme,
});

// Empty means she does not charge.
const feeCentsOf = (fee: string) => (fee.trim() === '' ? 0 : pesosToCents(fee));

const problemsOf = (fields: SettingsFields): Partial<Record<keyof SettingsFields, string>> => ({
  ...(fields.practitionerName.trim().length > NAME_MAX && { practitionerName: text.nameTooLong }),
  ...(fields.clinicName.trim().length > NAME_MAX && { clinicName: text.clinicTooLong }),
  ...(feeCentsOf(fields.fee) === null && { fee: text.fee }),
  ...(templateTooLong(fields.waBody) && { waBody: text.messageTooLong }),
});

/** Only what changed: the API keeps the rest as it is. */
const changesOf = (settings: SettingsDto, fields: SettingsFields): SettingsChanges => {
  const feeCents = feeCentsOf(fields.fee);
  const template = templateOfBody(fields.waBody);
  return {
    ...(fields.practitionerName.trim() !== settings.practitionerName && { practitionerName: fields.practitionerName.trim() }),
    ...(fields.clinicName.trim() !== settings.clinicName && { clinicName: fields.clinicName.trim() }),
    ...(feeCents !== null && feeCents !== settings.defaultFeeCents && { defaultFeeCents: feeCents }),
    ...(template !== settings.waMessageTemplate && { waMessageTemplate: template }),
    ...(fields.color !== settings.primaryColor && { primaryColor: fields.color }),
    ...(fields.theme !== settings.theme && { theme: fields.theme }),
  };
};

export { changesOf, fieldsOf, problemsOf };
export type { SettingsChanges, SettingsFields };
