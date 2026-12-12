import { messages } from '@/lib/messages/es-MX';

const text = messages.settings.telegram;

const DIGEST_HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const LEAD_MINUTES = [5, 10, 15, 30, 45, 60, 90, 120];

type ChoiceOption = { value: string; label: string };

const hourOptions = (): ChoiceOption[] => DIGEST_HOURS.map((hour) => ({ value: String(hour), label: text.hour(hour) }));

/** The usual choices; a saved value outside them (the API takes any from 5 to 120) is kept so it still shows. */
const leadOptions = (current: number): ChoiceOption[] => {
  const minutes = LEAD_MINUTES.includes(current) ? LEAD_MINUTES : [...LEAD_MINUTES, current].sort((a, b) => a - b);
  return minutes.map((value) => ({ value: String(value), label: text.minutesBefore(value) }));
};

type TelegramView = 'off' | 'unlinked' | 'linked';

const telegramView = (status: { configured: boolean; linked: boolean }): TelegramView =>
  !status.configured ? 'off' : status.linked ? 'linked' : 'unlinked';

export { hourOptions, leadOptions, telegramView };
export type { ChoiceOption, TelegramView };
