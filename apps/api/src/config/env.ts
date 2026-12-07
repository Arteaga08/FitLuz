type NodeEnv = 'development' | 'production' | 'test';

type StorageCredentials = Readonly<{ cloudName: string; apiKey: string; apiSecret: string }>;

type TelegramCredentials = Readonly<{ botToken: string; webhookSecret: string; botUsername: string }>;

type Env = Readonly<{
  nodeEnv: NodeEnv;
  port: number;
  appName: string;
  mongodbUri: string;
  jwtSecret: string;
  encryptionKey: string;
  clientUrl: string;
  cookieSecure: boolean;
  rateLimitEnabled: boolean;
  trustProxyHops: number;
  // null = no Cloudinary credentials: the API falls back to the in-memory stub (development and test only).
  storage: StorageCredentials | null;
  // null = Telegram notices are not configured: stub notifier, no webhook, no scheduler.
  telegram: TelegramCredentials | null;
}>;

const NODE_ENVS: readonly NodeEnv[] = ['development', 'production', 'test'];
const MIN_SECRET_LENGTH = 48;
const DB_NAME_PATTERN = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)/;

const STORAGE_VARIABLES = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const;

const TELEGRAM_VARIABLES = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET', 'TELEGRAM_BOT_USERNAME'] as const;
// Telegram accepts up to 256 of these characters as the secret_token of a webhook.
const WEBHOOK_SECRET_PATTERN = /^[A-Za-z0-9_-]{32,256}$/;
const BOT_USERNAME_PATTERN = /^[A-Za-z0-9_]{5,32}$/;

// All or none, optional in every environment. Messages name the variable, never its value.
const parseTelegram = (source: NodeJS.ProcessEnv, errors: string[]): TelegramCredentials | null => {
  const [botToken = '', webhookSecret = '', botUsername = ''] = TELEGRAM_VARIABLES.map((name) => source[name]?.trim() ?? '');
  const values = [botToken, webhookSecret, botUsername];
  if (!values.some(Boolean)) return null;
  TELEGRAM_VARIABLES.forEach((name, index) => {
    if (!values[index]) errors.push(`${name} is required`);
  });
  if (webhookSecret && !WEBHOOK_SECRET_PATTERN.test(webhookSecret)) {
    errors.push('TELEGRAM_WEBHOOK_SECRET must be 32 to 256 characters of A-Z, a-z, 0-9, _ or -');
  }
  if (botUsername && !BOT_USERNAME_PATTERN.test(botUsername)) {
    errors.push('TELEGRAM_BOT_USERNAME must be the bot username without @');
  }
  return Object.freeze({ botToken, webhookSecret, botUsername });
};

const parseBoolean = (raw: string | undefined, fallback: boolean, name: string, errors: string[]): boolean => {
  if (raw === undefined || raw.trim() === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  errors.push(`${name} must be "true" or "false"`);
  return fallback;
};

const parseInteger = (
  raw: string | undefined,
  fallback: number,
  name: string,
  range: { min: number; max: number },
  errors: string[],
): number => {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < range.min || value > range.max) {
    errors.push(`${name} must be an integer between ${range.min} and ${range.max}`);
    return fallback;
  }
  return value;
};

// Fail-fast: collects every problem and throws once. Never echoes secret values.
const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => {
  const errors: string[] = [];

  const required = (name: string): string => {
    const value = source[name]?.trim();
    if (!value) {
      errors.push(`${name} is required`);
      return '';
    }
    return value;
  };

  const requiredSecret = (name: string): string => {
    const value = required(name);
    if (value && value.length < MIN_SECRET_LENGTH) {
      errors.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    return value;
  };

  const nodeEnv = NODE_ENVS.find((candidate) => candidate === source.NODE_ENV);
  if (!nodeEnv) errors.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}`);

  const mongodbUri = required('MONGODB_URI');
  if (mongodbUri && !DB_NAME_PATTERN.test(mongodbUri)) {
    errors.push('MONGODB_URI must include an explicit database name');
  }

  const jwtSecret = requiredSecret('JWT_SECRET');
  const encryptionKey = requiredSecret('ENCRYPTION_KEY');
  const appName = required('APP_NAME');

  let clientUrl = required('CLIENT_URL');
  if (clientUrl) {
    try {
      const parsed = new URL(clientUrl);
      if (nodeEnv === 'production' && parsed.protocol !== 'https:') {
        errors.push('CLIENT_URL must use https in production');
      }
      clientUrl = parsed.origin;
    } catch {
      errors.push('CLIENT_URL must be a valid URL');
    }
  }

  const isDevelopment = nodeEnv === 'development';
  const cookieSecure = parseBoolean(source.COOKIE_SECURE, !isDevelopment, 'COOKIE_SECURE', errors);
  const rateLimitEnabled = parseBoolean(source.RATE_LIMIT_ENABLED, !isDevelopment, 'RATE_LIMIT_ENABLED', errors);
  const port = parseInteger(source.PORT, 4000, 'PORT', { min: 1, max: 65535 }, errors);
  const trustProxyHops = parseInteger(
    source.TRUST_PROXY_HOPS,
    0,
    'TRUST_PROXY_HOPS',
    { min: 0, max: 10 },
    errors,
  );

  // All or none. Production needs them: stub URLs would break the interface and the PDFs.
  const [cloudName, apiKey, apiSecret] = STORAGE_VARIABLES.map((name) => source[name]?.trim() ?? '');
  const storageValues = [cloudName, apiKey, apiSecret];
  if (nodeEnv === 'production' || storageValues.some(Boolean)) {
    STORAGE_VARIABLES.forEach((name, index) => {
      if (!storageValues[index]) errors.push(`${name} is required`);
    });
  }
  const storage = storageValues.every(Boolean)
    ? Object.freeze({ cloudName: cloudName ?? '', apiKey: apiKey ?? '', apiSecret: apiSecret ?? '' })
    : null;

  const telegram = parseTelegram(source, errors);

  if (errors.length > 0 || nodeEnv === undefined) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }

  return Object.freeze({
    nodeEnv,
    port,
    appName,
    mongodbUri,
    jwtSecret,
    encryptionKey,
    clientUrl,
    cookieSecure,
    rateLimitEnabled,
    trustProxyHops,
    storage,
    telegram,
  });
};

export { loadEnv };
export type { Env, NodeEnv, StorageCredentials, TelegramCredentials };
