import type { Env } from '../../config/env';
import type { Logger } from '../../config/logger';
import type { NotifierPort } from './notifierPort';
import { createStubNotifier } from './stubNotifier';
import type { StubNotifier } from './stubNotifier';
import { createTelegramNotifier } from './telegramNotifier';

type CreateNotifierDeps = { env: Pick<Env, 'telegram'>; logger: Pick<Logger, 'error' | 'info'> };

const createNotifier = ({ env, logger }: CreateNotifierDeps): NotifierPort | StubNotifier =>
  env.telegram ? createTelegramNotifier({ botToken: env.telegram.botToken, logger }) : createStubNotifier({ logger });

export { createNotifier };
