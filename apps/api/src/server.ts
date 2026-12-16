import { buildApp } from './app';
import { createAuthServices, createReminderServices, createVideoExpiryServices } from './config/container';
import { connectDb, disconnectDb } from './config/db';
import { loadEnv } from './config/env';
import type { Env } from './config/env';
import { loadEnvFile } from './config/loadEnvFile';
import { createLogger } from './config/logger';
import type { Logger } from './config/logger';
import { SCHEDULER_INTERVAL_MS } from './config/reminders';
import { WORKOUT_VIDEO_EXPIRY_INTERVAL_MS } from './config/workoutVideo';
import { createVideoStorage } from './integrations/videoStorage/createVideoStorage';
import type { VideoStorage } from './integrations/videoStorage/videoStoragePort';
import { startScheduler } from './jobs/scheduler';
import { createApiRouter } from './routes';
import { ensureIndexes } from './services/ensureIndexes';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const startReminderScheduler = (env: Env, logger: Logger) => {
  const { audit } = createAuthServices({ env, logger });
  const { reminderJob, dailyDigest } = createReminderServices({ env, logger, audit });
  return startScheduler({
    jobs: [
      { name: 'reminders', run: reminderJob.runTick },
      { name: 'dailyDigest', run: dailyDigest.runTick },
    ],
    intervalMs: SCHEDULER_INTERVAL_MS,
    logger,
  });
};

// Always on, with or without Telegram. It shares the storage of the app: the stub bucket lives in memory, so a second
// instance would delete from an empty one.
const startVideoExpiryScheduler = (env: Env, logger: Logger, videoStorage: VideoStorage) => {
  const { audit } = createAuthServices({ env, logger });
  const { workoutVideoExpiry } = createVideoExpiryServices({ logger, audit, videoStorage });
  return startScheduler({
    jobs: [{ name: 'videoExpiry', run: workoutVideoExpiry.runTick }],
    intervalMs: WORKOUT_VIDEO_EXPIRY_INTERVAL_MS,
    logger,
  });
};

const start = async (): Promise<void> => {
  let env: Env;
  try {
    loadEnvFile();
    env = loadEnv();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Invalid environment'}\n`);
    process.exit(1);
  }

  const logger = createLogger(env);
  await connectDb(env, logger);
  // Before listening: if an index cannot be built, the API does not serve without that guarantee.
  await ensureIndexes(logger);

  const videoStorage = createVideoStorage({ env, logger });
  const app = buildApp({ env, logger, apiRouter: createApiRouter({ env, logger, videoStorage }) });
  const server = app.listen(env.port, (error?: Error) => {
    if (error) {
      logger.error({ errorName: error.name, code: (error as NodeJS.ErrnoException).code }, 'API failed to listen');
      disconnectDb()
        .catch(() => undefined)
        .finally(() => process.exit(1));
      return;
    }
    logger.info({ port: env.port, nodeEnv: env.nodeEnv }, 'API listening');
  });

  // Notices only run in the real process (never in tests or scripts) and only with Telegram configured.
  const scheduler = env.telegram ? startReminderScheduler(env, logger) : null;

  const videoScheduler = startVideoExpiryScheduler(env, logger, videoStorage);

  let shuttingDown = false;
  const shutdown = (reason: string, exitCode: number): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    const schedulerStopped = Promise.all([scheduler?.stop(), videoScheduler.stop()]);
    logger.info({ reason }, 'Shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(() => {
      Promise.resolve(schedulerStopped)
        .then(disconnectDb)
        .catch(() => undefined)
        .finally(() => process.exit(exitCode));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('unhandledRejection', (reason) => {
    logger.error({ errorName: reason instanceof Error ? reason.name : 'UnknownRejection' }, 'Unhandled rejection');
    shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (error) => {
    logger.error({ errorName: error.name }, 'Uncaught exception');
    shutdown('uncaughtException', 1);
  });
};

start().catch((error: unknown) => {
  process.stderr.write(`Failed to start: ${error instanceof Error ? error.name : 'unknown error'}\n`);
  process.exit(1);
});
