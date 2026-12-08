import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { createCalendarEventCodec } from '../../src/services/calendarEventCodec';
import { AppError } from '../../src/utils/AppError';
import { createFieldCipher } from '../../src/utils/fieldCipher';

const cipher = createFieldCipher('fixture-key-0123456789-abcdefghij-0123456789-xyz', 'clinical');
const build = () => {
  const logger = { error: vi.fn() };
  return { codec: createCalendarEventCodec({ cipher, logger }), logger };
};
const id = () => new Types.ObjectId().toString();
const content = () => ({ title: 'Revisión de diabetes', notes: 'Trae sus estudios de glucosa' });

describe('calendarEventCodec', () => {
  it('round-trips the title and the notes', () => {
    const { codec } = build();
    const eventId = id();
    expect(codec.decrypt(eventId, codec.encrypt(eventId, content()))).toEqual(content());
  });

  it('stores a v1 ciphertext with nothing readable inside', () => {
    const { codec } = build();
    const payload = codec.encrypt(id(), content());
    expect(payload.startsWith('v1:')).toBe(true);
    for (const text of ['diabetes', 'glucosa', 'title']) expect(payload).not.toContain(text);
  });

  it('rejects a payload copied to another event with a generic 500 and a log with only the id', () => {
    const { codec, logger } = build();
    const payload = codec.encrypt(id(), content());
    const otherId = id();
    let thrown: unknown;
    try {
      codec.decrypt(otherId, payload);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({ statusCode: 500, message: expect.stringContaining('No pudimos abrir este evento') });
    expect(logger.error).toHaveBeenCalledWith({ eventId: otherId }, expect.any(String));
  });

  it('rejects a payload that decrypts but has the wrong shape', () => {
    const { codec, logger } = build();
    const eventId = id();
    const payload = cipher.encrypt(JSON.stringify({ title: 42 }), `calendarEvent:${eventId}:content`);
    expect(() => codec.decrypt(eventId, payload)).toThrow(AppError);
    expect(logger.error).toHaveBeenCalledWith({ eventId }, expect.any(String));
  });
});
