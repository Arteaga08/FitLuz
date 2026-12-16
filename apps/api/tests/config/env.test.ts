import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { getAllowedOrigins } from '../../src/config/origins';

const SECRET_A = 'abcdefghij012345'.repeat(3);
const SECRET_B = 'klmnopqrst678901'.repeat(3);

const validSource = (overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv => ({
  NODE_ENV: 'development',
  PORT: '4000',
  APP_NAME: 'Mi Consultorio',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/app_dev',
  JWT_SECRET: SECRET_A,
  ENCRYPTION_KEY: SECRET_B,
  CLIENT_URL: 'http://localhost:3000',
  ...overrides,
});

const R2_ENV = {
  R2_ACCOUNT_ID: 'a'.repeat(32),
  R2_ACCESS_KEY_ID: 'access-key-id-value',
  R2_SECRET_ACCESS_KEY: 'r2-secret-that-must-not-leak',
  R2_BUCKET: 'fitluz-videos',
};

const PROXY_SHARED_SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

const CLOUDINARY = {
  CLOUDINARY_CLOUD_NAME: 'demo-cloud',
  CLOUDINARY_API_KEY: '123456789012345',
  CLOUDINARY_API_SECRET: 'super-secret-value-that-must-not-leak',
};

describe('loadEnv', () => {
  it('returns a frozen, typed config for a valid environment', () => {
    const env = loadEnv(validSource());
    expect(env.nodeEnv).toBe('development');
    expect(env.port).toBe(4000);
    expect(env.appName).toBe('Mi Consultorio');
    expect(env.clientUrl).toBe('http://localhost:3000');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('rejects an unexpected NODE_ENV', () => {
    expect(() => loadEnv(validSource({ NODE_ENV: 'staging' }))).toThrow(/NODE_ENV/);
  });

  it('lists every missing required variable in one error', () => {
    expect(() => loadEnv({ NODE_ENV: 'development' })).toThrow(
      /MONGODB_URI is required[\s\S]*JWT_SECRET is required[\s\S]*ENCRYPTION_KEY is required[\s\S]*APP_NAME is required[\s\S]*CLIENT_URL is required/,
    );
  });

  it('rejects secrets shorter than 48 characters', () => {
    expect(() => loadEnv(validSource({ JWT_SECRET: 'a'.repeat(47) }))).toThrow(/JWT_SECRET must be at least 48/);
    expect(() => loadEnv(validSource({ JWT_SECRET: SECRET_A }))).not.toThrow();
    expect(() => loadEnv(validSource({ JWT_SECRET: 'short' }))).toThrow(/JWT_SECRET must be at least 48/);
    expect(() => loadEnv(validSource({ ENCRYPTION_KEY: 'short' }))).toThrow(/ENCRYPTION_KEY must be at least 48/);
  });

  it('never echoes secret values in the error message', () => {
    try {
      loadEnv(validSource({ JWT_SECRET: 'super-secret-short' }));
    } catch (error) {
      expect((error as Error).message).not.toContain('super-secret-short');
    }
  });

  it('requires an explicit database name in the Mongo URI', () => {
    expect(() => loadEnv(validSource({ MONGODB_URI: 'mongodb://127.0.0.1:27017' }))).toThrow(/database name/);
    expect(() => loadEnv(validSource({ MONGODB_URI: 'mongodb://127.0.0.1:27017/?retryWrites=true' }))).toThrow(
      /database name/,
    );
    expect(() =>
      loadEnv(validSource({ MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/app?retryWrites=true' })),
    ).not.toThrow();
  });

  it('requires an https CLIENT_URL in production', () => {
    const production = { NODE_ENV: 'production', CLIENT_URL: 'http://app.example.com', PROXY_SHARED_SECRET, ...CLOUDINARY, ...R2_ENV };
    expect(() => loadEnv(validSource(production))).toThrow(/CLIENT_URL must use https/);
    expect(() => loadEnv(validSource({ ...production, CLIENT_URL: 'https://app.example.com' }))).not.toThrow();
  });

  it('defaults security toggles to safe values outside development', () => {
    const dev = loadEnv(validSource());
    expect(dev.cookieSecure).toBe(false);
    expect(dev.rateLimitEnabled).toBe(false);

    const prod = loadEnv(validSource({ NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com', PROXY_SHARED_SECRET, ...CLOUDINARY, ...R2_ENV }));
    expect(prod.cookieSecure).toBe(true);
    expect(prod.rateLimitEnabled).toBe(true);

    const test = loadEnv(validSource({ NODE_ENV: 'test' }));
    expect(test.cookieSecure).toBe(true);
    expect(test.rateLimitEnabled).toBe(true);
  });

  it('lets explicit variables override the defaults and validates their format', () => {
    const env = loadEnv(validSource({ COOKIE_SECURE: 'true', RATE_LIMIT_ENABLED: 'true' }));
    expect(env.cookieSecure).toBe(true);
    expect(env.rateLimitEnabled).toBe(true);
    expect(() => loadEnv(validSource({ COOKIE_SECURE: 'yes' }))).toThrow(/COOKIE_SECURE/);
    expect(() => loadEnv(validSource({ PORT: '99999' }))).toThrow(/PORT/);
  });

  describe('storage (Cloudinary)', () => {
    it('is null in development and test when no credentials are set', () => {
      expect(loadEnv(validSource()).storage).toBeNull();
      expect(loadEnv(validSource({ NODE_ENV: 'test' })).storage).toBeNull();
      expect(loadEnv(validSource({ CLOUDINARY_CLOUD_NAME: '  ', CLOUDINARY_API_KEY: '' })).storage).toBeNull();
    });

    it('returns the three credentials, frozen, when all are set', () => {
      const env = loadEnv(validSource(CLOUDINARY));
      expect(env.storage).toEqual({
        cloudName: 'demo-cloud',
        apiKey: '123456789012345',
        apiSecret: 'super-secret-value-that-must-not-leak',
      });
      expect(Object.isFrozen(env.storage)).toBe(true);
    });

    it('rejects a partial set and names the missing variables without echoing any value', () => {
      let message = '';
      try {
        loadEnv(validSource({ CLOUDINARY_CLOUD_NAME: 'demo-cloud', CLOUDINARY_API_SECRET: CLOUDINARY.CLOUDINARY_API_SECRET }));
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toMatch(/CLOUDINARY_API_KEY is required/);
      expect(message).not.toMatch(/CLOUDINARY_CLOUD_NAME is required/);
      expect(message).not.toContain(CLOUDINARY.CLOUDINARY_API_SECRET);
      expect(message).not.toContain('demo-cloud');
    });

    it('requires all three in production', () => {
      const production = { NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com', PROXY_SHARED_SECRET };
      expect(() => loadEnv(validSource(production))).toThrow(
        /CLOUDINARY_CLOUD_NAME is required[\s\S]*CLOUDINARY_API_KEY is required[\s\S]*CLOUDINARY_API_SECRET is required/,
      );
      expect(loadEnv(validSource({ ...production, ...CLOUDINARY, ...R2_ENV })).storage).not.toBeNull();
    });
  });
});

describe('getAllowedOrigins', () => {
  it('includes localhost origins only outside production', () => {
    const dev = getAllowedOrigins({ nodeEnv: 'development', clientUrl: 'https://app.example.com/' });
    expect(dev).toContain('https://app.example.com');
    expect(dev).toContain('http://localhost:3000');

    const prod = getAllowedOrigins({ nodeEnv: 'production', clientUrl: 'https://app.example.com' });
    expect(prod).toEqual(['https://app.example.com']);
  });
});

const TELEGRAM = {
  TELEGRAM_BOT_TOKEN: '123456:bot-token-that-must-not-leak',
  TELEGRAM_WEBHOOK_SECRET: 'w'.repeat(32),
  TELEGRAM_BOT_USERNAME: 'mi_consultorio_bot',
};

describe('loadEnv telegram', () => {
  it('returns a frozen object when the three variables are set', () => {
    const env = loadEnv(validSource(TELEGRAM));
    expect(env.telegram).toEqual({
      botToken: TELEGRAM.TELEGRAM_BOT_TOKEN,
      webhookSecret: TELEGRAM.TELEGRAM_WEBHOOK_SECRET,
      botUsername: TELEGRAM.TELEGRAM_BOT_USERNAME,
    });
    expect(Object.isFrozen(env.telegram)).toBe(true);
  });

  it('is null when none is set, in every environment', () => {
    expect(loadEnv(validSource()).telegram).toBeNull();
  });

  it.each(Object.keys(TELEGRAM))('requires the three together: %s missing', (name) => {
    expect(() => loadEnv(validSource({ ...TELEGRAM, [name]: undefined }))).toThrow(new RegExp(`${name} is required`));
  });

  it.each(['w'.repeat(31), `${'w'.repeat(32)}!`, 'w'.repeat(257)])('rejects a bad webhook secret (%#)', (secret) => {
    expect(() => loadEnv(validSource({ ...TELEGRAM, TELEGRAM_WEBHOOK_SECRET: secret }))).toThrow(/TELEGRAM_WEBHOOK_SECRET/);
  });

  it.each(['@mi_consultorio_bot', 'mi bot', 'abc', 'a'.repeat(33)])('rejects the bot username %s', (username) => {
    expect(() => loadEnv(validSource({ ...TELEGRAM, TELEGRAM_BOT_USERNAME: username }))).toThrow(/TELEGRAM_BOT_USERNAME/);
  });

  it('never echoes a value in the error', () => {
    let message = '';
    try {
      loadEnv(validSource({ ...TELEGRAM, TELEGRAM_WEBHOOK_SECRET: 'short-secret', TELEGRAM_BOT_USERNAME: undefined }));
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('TELEGRAM_WEBHOOK_SECRET');
    expect(message).not.toContain('short-secret');
    expect(message).not.toContain(TELEGRAM.TELEGRAM_BOT_TOKEN);
  });
});

describe('loadEnv hardening', () => {
  const production = { NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com', PROXY_SHARED_SECRET, ...CLOUDINARY, ...R2_ENV };

  it('accepts a complete production configuration', () => {
    expect(loadEnv(validSource(production))).toMatchObject({
      cookieSecure: true,
      rateLimitEnabled: true,
      proxySharedSecret: PROXY_SHARED_SECRET,
    });
  });

  it.each(['COOKIE_SECURE', 'RATE_LIMIT_ENABLED'])('refuses %s=false in production', (name) => {
    expect(() => loadEnv(validSource({ ...production, [name]: 'false' }))).toThrow(`${name} cannot be false in production`);
  });

  it('requires PROXY_SHARED_SECRET in production', () => {
    expect(() => loadEnv(validSource({ ...production, PROXY_SHARED_SECRET: undefined }))).toThrow(
      /PROXY_SHARED_SECRET is required/,
    );
  });

  it('refuses a weak or reused PROXY_SHARED_SECRET, without echoing it', () => {
    const load = (value: string) => () => loadEnv(validSource({ ...production, PROXY_SHARED_SECRET: value }));
    expect(load('short-secret')).toThrow(/PROXY_SHARED_SECRET must be at least 48/);
    expect(load('a'.repeat(48))).toThrow(/PROXY_SHARED_SECRET is too repetitive/);
    expect(load(validSource().JWT_SECRET ?? '')).toThrow(/PROXY_SHARED_SECRET must differ/);
    expect(load(validSource().ENCRYPTION_KEY ?? '')).toThrow(/PROXY_SHARED_SECRET must differ/);
    expect(load('short-secret')).not.toThrow(/short-secret/);
  });

  it('has no proxy secret in development unless one is set', () => {
    expect(loadEnv(validSource()).proxySharedSecret).toBeNull();
    expect(loadEnv(validSource({ PROXY_SHARED_SECRET })).proxySharedSecret).toBe(PROXY_SHARED_SECRET);
  });

  it('only runs in production inside the container image', () => {
    expect(() => loadEnv(validSource({ APP_RUNTIME: 'container' }))).toThrow(/NODE_ENV must be production/);
    expect(() => loadEnv(validSource({ ...production, APP_RUNTIME: 'container' }))).not.toThrow();
  });

  it('refuses the same value for both secrets', () => {
    expect(() => loadEnv(validSource({ ENCRYPTION_KEY: SECRET_A }))).toThrow(/ENCRYPTION_KEY must differ from JWT_SECRET/);
  });

  it('refuses a secret made of a few repeated characters', () => {
    expect(() => loadEnv(validSource({ JWT_SECRET: 'abc'.repeat(16) }))).toThrow(/JWT_SECRET is too repetitive/);
  });
});

const R2 = R2_ENV;

describe('loadEnv video storage (R2)', () => {
  it('is null when none is set outside production', () => {
    expect(loadEnv(validSource()).videoStorage).toBeNull();
  });

  it('returns a frozen object when the four variables are set', () => {
    const env = loadEnv(validSource(R2));
    expect(env.videoStorage).toEqual({
      accountId: R2.R2_ACCOUNT_ID,
      accessKeyId: R2.R2_ACCESS_KEY_ID,
      secretAccessKey: R2.R2_SECRET_ACCESS_KEY,
      bucket: R2.R2_BUCKET,
    });
    expect(Object.isFrozen(env.videoStorage)).toBe(true);
  });

  it.each(Object.keys(R2))('requires the four together: %s missing', (name) => {
    expect(() => loadEnv(validSource({ ...R2, [name]: undefined }))).toThrow(new RegExp(`${name} is required`));
  });

  it('requires all four in production', () => {
    const production = { NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com', PROXY_SHARED_SECRET, ...CLOUDINARY };
    expect(() => loadEnv(validSource(production))).toThrow(
      /R2_ACCOUNT_ID is required[\s\S]*R2_ACCESS_KEY_ID is required[\s\S]*R2_SECRET_ACCESS_KEY is required[\s\S]*R2_BUCKET is required/,
    );
    expect(loadEnv(validSource({ ...production, ...R2 })).videoStorage).not.toBeNull();
  });

  it.each(['short', 'g'.repeat(32), 'a'.repeat(33)])('rejects the account id %s', (accountId) => {
    expect(() => loadEnv(validSource({ ...R2, R2_ACCOUNT_ID: accountId }))).toThrow(/R2_ACCOUNT_ID/);
  });

  it.each(['ab', 'Mayusculas', 'con_guion_bajo', '-empieza', 'termina-', 'a'.repeat(64)])('rejects the bucket %s', (bucket) => {
    expect(() => loadEnv(validSource({ ...R2, R2_BUCKET: bucket }))).toThrow(/R2_BUCKET/);
  });

  it('never echoes a value in the error', () => {
    let message = '';
    try {
      loadEnv(validSource({ ...R2, R2_BUCKET: 'Bad Bucket', R2_ACCESS_KEY_ID: undefined }));
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('R2_BUCKET');
    expect(message).not.toContain('Bad Bucket');
    expect(message).not.toContain(R2.R2_SECRET_ACCESS_KEY);
  });
});
