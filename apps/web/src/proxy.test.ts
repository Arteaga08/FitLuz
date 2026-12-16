// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config, proxy } from './proxy';

const SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

afterEach(() => vi.unstubAllEnvs());

// NextResponse.next tells Next which request headers to pass on through these response headers.
const forwarded = (response: Response, name: string) => response.headers.get(`x-middleware-request-${name}`);

describe('proxy', () => {
  it('sends the root to Inicio', () => {
    const response = proxy(new NextRequest('http://localhost:3100/'));

    expect(response.headers.get('location')).toBe('http://localhost:3100/inicio');
  });

  it('tells the API who the visitor is', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', SECRET);
    const request = new NextRequest('http://localhost:3100/api/v1/auth/login', {
      headers: { 'x-real-ip': '203.0.113.9', 'x-fitluz-client-ip': '1.2.3.4' },
    });

    const response = proxy(request);

    expect(forwarded(response, 'x-fitluz-client-ip')).toBe('203.0.113.9');
    expect(forwarded(response, 'x-fitluz-proxy-secret')).toBe(SECRET);
  });

  it('runs on the root and on the API', () => {
    expect(config.matcher).toEqual(['/', '/api/v1/((?!dev/video-bucket).*)']);
  });
});
