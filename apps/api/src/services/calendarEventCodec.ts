import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import type { FieldCipher } from '../utils/fieldCipher';

type CalendarEventCodecDeps = { cipher: FieldCipher; logger: Pick<Logger, 'error'> };

// What is stored (encrypted) for one event: free text that may carry health details.
type EventContent = { title: string; notes: string };

const DECRYPT_FAILED_MESSAGE = 'No pudimos abrir este evento. Intenta de nuevo y, si sigue igual, avisa a soporte.';

// Defends against a payload that decrypts fine but has the wrong shape (bad data, or a future bug).
const isEventContent = (value: unknown): value is EventContent =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Record<string, unknown>).title === 'string' &&
  typeof (value as Record<string, unknown>).notes === 'string';

// Binds the ciphertext to its event, so it cannot be copied to another record.
const contentAad = (eventId: string): string => `calendarEvent:${eventId}:content`;

const createCalendarEventCodec = ({ cipher, logger }: CalendarEventCodecDeps) => {
  const encrypt = (eventId: string, content: EventContent): string =>
    cipher.encrypt(JSON.stringify({ title: content.title, notes: content.notes }), contentAad(eventId));

  const decrypt = (eventId: string, payload: string): EventContent => {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(payload, contentAad(eventId)));
      if (isEventContent(parsed)) return { title: parsed.title, notes: parsed.notes };
    } catch {
      // Falls through to the generic failure below.
    }
    // Only the id: the error message and the payload could leak health details.
    logger.error({ eventId }, 'Calendar event could not be decrypted');
    throw new AppError(DECRYPT_FAILED_MESSAGE, 500, false);
  };

  return { encrypt, decrypt };
};

type CalendarEventCodec = ReturnType<typeof createCalendarEventCodec>;

export { createCalendarEventCodec };
export type { CalendarEventCodec, EventContent };
