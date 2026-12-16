import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiOrigin, getClientIpHeader } from './config';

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

describe('getClientIpHeader', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is x-real-ip outside production', () => {
    vi.stubEnv('CLIENT_IP_HEADER', '');

    expect(getClientIpHeader()).toBe('x-real-ip');
  });

  // A header nobody chose may be one the platform does not overwrite, and then any visitor writes their own IP.
  it('has to be chosen in production', () => {
    vi.stubEnv('CLIENT_IP_HEADER', '');
    vi.stubEnv('NODE_ENV', 'production');

    expect(() => getClientIpHeader()).toThrow('CLIENT_IP_HEADER');
  });
});
