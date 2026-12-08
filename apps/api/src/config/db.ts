import mongoose from 'mongoose';
import type { Env } from './env';
import type { Logger } from './logger';

type RetryOptions = {
  retries: number;
  baseDelayMs: number;
  onRetry?: (attempt: number, delayMs: number) => void;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const connectWithRetry = async (connect: () => Promise<unknown>, options: RetryOptions): Promise<void> => {
  const { retries, baseDelayMs, onRetry, sleep = defaultSleep } = options;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await connect();
      return;
    } catch (error) {
      if (attempt >= retries) throw error;
      const delayMs = baseDelayMs * 2 ** attempt;
      onRetry?.(attempt + 1, delayMs);
      await sleep(delayMs);
    }
  }
};

// autoIndex is off in production: server.ts creates the indexes before listening.
// Connection errors are not logged verbatim because they can include the URI.
const connectDb = async (env: Pick<Env, 'mongodbUri' | 'nodeEnv'>, logger: Pick<Logger, 'warn' | 'info'>): Promise<void> => {
  mongoose.set('strictQuery', true);
  await connectWithRetry(
    () =>
      mongoose.connect(env.mongodbUri, {
        autoIndex: env.nodeEnv !== 'production',
        serverSelectionTimeoutMS: 5000,
      }),
    {
      retries: 5,
      baseDelayMs: 1000,
      onRetry: (attempt, delayMs) => logger.warn({ attempt, delayMs }, 'MongoDB connection failed, retrying'),
    },
  );
  logger.info('MongoDB connected');
};

const disconnectDb = (): Promise<void> => mongoose.disconnect();

export { connectDb, connectWithRetry, disconnectDb };
