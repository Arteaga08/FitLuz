import { loadEnv } from '../../src/config/env';
import type { Env } from '../../src/config/env';

const createTestEnv = (overrides: Record<string, string> = {}): Env =>
  loadEnv({
    NODE_ENV: 'test',
    PORT: '4000',
    APP_NAME: 'Test App',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/app_test',
    JWT_SECRET: 'test-jwt-secret-0123456789-abcdefghij-0123456789',
    ENCRYPTION_KEY: 'test-encryption-key-0123456789-klmnopqrst-012345',
    CLIENT_URL: 'http://localhost:3000',
    COOKIE_SECURE: 'false',
    RATE_LIMIT_ENABLED: 'false',
    ...overrides,
  });

export { createTestEnv };
