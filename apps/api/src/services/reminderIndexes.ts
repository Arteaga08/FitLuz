import { DigestRun } from '../models/DigestRun';
import { TelegramLink } from '../models/TelegramLink';
import { TelegramLinkToken } from '../models/TelegramLinkToken';

// createIndexes ignores autoIndex (init does not) and is a no-op when the index already exists.
const ensureReminderIndexes = async (): Promise<void> => {
  await Promise.all([DigestRun.createIndexes(), TelegramLink.createIndexes(), TelegramLinkToken.createIndexes()]);
};

export { ensureReminderIndexes };
