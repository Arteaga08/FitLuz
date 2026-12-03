import pino from 'pino';
import type { DestinationStream, Logger } from 'pino';
import type { Env } from './env';

const SENSITIVE_FIELDS = [
  'password',
  'token',
  'refreshToken',
  'secret',
  'twoFactorSecret',
  'email',
  'phone',
  'firstName',
  'lastName',
];

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  ...SENSITIVE_FIELDS,
  ...SENSITIVE_FIELDS.map((field) => `*.${field}`),
];

const createLogger = (env: Pick<Env, 'nodeEnv' | 'appName'>, destination?: DestinationStream): Logger => {
  const level = env.nodeEnv === 'test' ? 'silent' : env.nodeEnv === 'development' ? 'debug' : 'info';
  return pino(
    {
      level,
      base: { app: env.appName },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    },
    destination,
  );
};

export { createLogger };
export type { Logger };
