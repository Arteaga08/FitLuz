import { afterEach, describe, expect, it, vi } from 'vitest';
import { forwardClient, trustedClientHeaders } from './forwardClient';

const SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

afterEach(() => vi.unstubAllEnvs());

describe('forwardClient', () => {
  it('sends the visitor IP from x-real-ip with the secret, and keeps the other headers', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', SECRET);

    const headers = forwardClient(new Headers({ 'x-real-ip': '203.0.113.9', cookie: 'a=1' }));

    expect(headers.get('x-fitluz-client-ip')).toBe('203.0.113.9');
    expect(headers.get('x-fitluz-proxy-secret')).toBe(SECRET);
    expect(headers.get('cookie')).toBe('a=1');
  });

  it('reads the header named by CLIENT_IP_HEADER', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', SECRET);
    vi.stubEnv('CLIENT_IP_HEADER', 'cf-connecting-ip');

    const headers = forwardClient(new Headers({ 'x-real-ip': '10.0.0.1', 'cf-connecting-ip': '203.0.113.9' }));

    expect(headers.get('x-fitluz-client-ip')).toBe('203.0.113.9');
  });

  it('never passes on what the visitor wrote in its own headers', () => {
    const forged = { 'x-fitluz-client-ip': '1.2.3.4', 'x-fitluz-proxy-secret': 'guess' };

    for (const secret of [SECRET, '']) {
      vi.stubEnv('PROXY_SHARED_SECRET', secret);
      const headers = forwardClient(new Headers(forged));
      expect(headers.get('x-fitluz-client-ip')).toBeNull();
      expect(headers.get('x-fitluz-proxy-secret')).toBe(secret || null);
    }
  });

  it('adds nothing without a secret in development', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', '');

    expect(trustedClientHeaders(new Headers({ 'x-real-ip': '203.0.113.9' }))).toEqual({});
  });

  it('fails in production without a secret', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', '');
    vi.stubEnv('NODE_ENV', 'production');

    expect(() => forwardClient(new Headers())).toThrow('PROXY_SHARED_SECRET');
  });
});
