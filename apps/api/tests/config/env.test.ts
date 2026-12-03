import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env';
import { getAllowedOrigins } from '../../src/config/origins';

const SECRET_A = 'a'.repeat(48);
const SECRET_B = 'b'.repeat(48);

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
    expect(() => loadEnv(validSource({ JWT_SECRET: 'a'.repeat(48) }))).not.toThrow();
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
    const production = { NODE_ENV: 'production', CLIENT_URL: 'http://app.example.com' };
    expect(() => loadEnv(validSource(production))).toThrow(/CLIENT_URL must use https/);
    expect(() => loadEnv(validSource({ ...production, CLIENT_URL: 'https://app.example.com' }))).not.toThrow();
  });

  it('defaults security toggles to safe values outside development', () => {
    const dev = loadEnv(validSource());
    expect(dev.cookieSecure).toBe(false);
    expect(dev.rateLimitEnabled).toBe(false);

    const prod = loadEnv(validSource({ NODE_ENV: 'production', CLIENT_URL: 'https://app.example.com' }));
    expect(prod.cookieSecure).toBe(true);
    expect(prod.rateLimitEnabled).toBe(true);

    const test = loadEnv(validSource({ NODE_ENV: 'test' }));
    expect(test.cookieSecure).toBe(true);
    expect(test.rateLimitEnabled).toBe(true);
  });

  it('lets explicit variables override the defaults and validates their format', () => {
    const env = loadEnv(validSource({ COOKIE_SECURE: 'true', RATE_LIMIT_ENABLED: 'true', TRUST_PROXY_HOPS: '2' }));
    expect(env.cookieSecure).toBe(true);
    expect(env.rateLimitEnabled).toBe(true);
    expect(env.trustProxyHops).toBe(2);
    expect(() => loadEnv(validSource({ COOKIE_SECURE: 'yes' }))).toThrow(/COOKIE_SECURE/);
    expect(() => loadEnv(validSource({ TRUST_PROXY_HOPS: '-1' }))).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadEnv(validSource({ PORT: '99999' }))).toThrow(/PORT/);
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
