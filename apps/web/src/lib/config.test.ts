import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiOrigin } from './config';

describe('getApiOrigin', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps only the origin of API_ORIGIN', () => {
    vi.stubEnv('API_ORIGIN', 'https://api.example.com/some/path');

    expect(getApiOrigin()).toBe('https://api.example.com');
  });

  it('falls back to the local API outside production', () => {
    vi.stubEnv('API_ORIGIN', '');

    expect(getApiOrigin()).toBe('http://127.0.0.1:4000');
  });

  it('fails fast in production without API_ORIGIN', () => {
    vi.stubEnv('API_ORIGIN', '');
    vi.stubEnv('NODE_ENV', 'production');

    expect(() => getApiOrigin()).toThrow('API_ORIGIN');
  });
});
