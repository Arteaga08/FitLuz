import { describe, expect, it } from 'vitest';
import { DigestRun } from '../../src/models/DigestRun';
import { TelegramLink } from '../../src/models/TelegramLink';
import { ensureReminderIndexes } from '../../src/services/reminderIndexes';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('reminder_indexes_test');

describe('ensureReminderIndexes', () => {
  // Production connects with autoIndex off: without these indexes the digest would repeat every minute.
  it('creates the indexes the claims depend on', async () => {
    await Promise.all([DigestRun.collection.dropIndexes(), TelegramLink.collection.dropIndexes()]);
    await ensureReminderIndexes();
    await DigestRun.create({ day: '2026-12-07' });
    await expect(DigestRun.create({ day: '2026-12-07' })).rejects.toMatchObject({ code: 11000 });
    await TelegramLink.create({ chatId: '1', linkedAt: new Date() });
    await expect(TelegramLink.create({ chatId: '2', linkedAt: new Date() })).rejects.toMatchObject({ code: 11000 });
  });
});
