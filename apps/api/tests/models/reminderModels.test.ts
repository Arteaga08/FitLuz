import { describe, expect, it } from 'vitest';
import { DigestRun } from '../../src/models/DigestRun';
import { Settings } from '../../src/models/Settings';
import { TelegramLink } from '../../src/models/TelegramLink';
import { TelegramLinkToken } from '../../src/models/TelegramLinkToken';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('reminder_models_test');

const IN_TEN_MINUTES = new Date(Date.now() + 600_000);
const ttlIndex = async (model: { collection: { indexes: () => Promise<Array<Record<string, unknown>>> } }, field: string) =>
  (await model.collection.indexes()).find((index) => field in (index.key as object));

describe('TelegramLink', () => {
  it('is a singleton', async () => {
    await TelegramLink.create({ chatId: '1', linkedAt: new Date() });
    await expect(TelegramLink.create({ chatId: '2', linkedAt: new Date() })).rejects.toMatchObject({ code: 11000 });
  });

  it('does not select the chat id by default', async () => {
    await TelegramLink.create({ chatId: '987654', linkedAt: new Date() });
    expect((await TelegramLink.findOne())?.chatId).toBeUndefined();
    expect((await TelegramLink.findOne().select('+chatId'))?.chatId).toBe('987654');
  });
});

describe('TelegramLinkToken', () => {
  it('keeps one token at a time and expires it with a TTL index', async () => {
    await TelegramLinkToken.create({ tokenHash: 'a'.repeat(64), expiresAt: IN_TEN_MINUTES });
    await expect(TelegramLinkToken.create({ tokenHash: 'b'.repeat(64), expiresAt: IN_TEN_MINUTES })).rejects.toMatchObject({ code: 11000 });
    expect(await ttlIndex(TelegramLinkToken, 'expiresAt')).toMatchObject({ expireAfterSeconds: 0 });
    expect(await ttlIndex(TelegramLinkToken, 'tokenHash')).toMatchObject({ unique: true });
  });
});

describe('DigestRun', () => {
  it('allows one run per day and forgets it after 14 days', async () => {
    await DigestRun.create({ day: '2026-12-10' });
    await expect(DigestRun.create({ day: '2026-12-10' })).rejects.toMatchObject({ code: 11000 });
    expect(await ttlIndex(DigestRun, 'createdAt')).toMatchObject({ expireAfterSeconds: 1_209_600 });
  });

  it('rejects a malformed day', async () => {
    await expect(DigestRun.create({ day: '10/12/2026' })).rejects.toThrow();
  });
});

describe('Settings reminder fields', () => {
  it('defaults to a 7:00 digest and 30 minutes before each appointment', async () => {
    expect(await Settings.create({})).toMatchObject({ dailyDigestHour: 7, appointmentLeadMinutes: 30 });
  });

  it.each([
    { dailyDigestHour: -1 },
    { dailyDigestHour: 24 },
    { dailyDigestHour: 7.5 },
    { appointmentLeadMinutes: 4 },
    { appointmentLeadMinutes: 121 },
    { appointmentLeadMinutes: 30.5 },
  ])('rejects %o', async (fields) => {
    await expect(Settings.create(fields)).rejects.toThrow();
  });
});
