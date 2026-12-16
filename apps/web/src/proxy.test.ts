// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config, proxy } from './proxy';

const SECRET = 'test-proxy-secret-0123456789-abcdefghij-uvwxyz0123';

afterEach(() => vi.unstubAllEnvs());

// NextResponse.next tells Next which request headers to pass on through these response headers.
const forwarded = (response: Response, name: string) => response.headers.get(`x-middleware-request-${name}`);
const visit = (path: string, headers?: HeadersInit) =>
  proxy(new NextRequest(`http://localhost:3100${path}`, headers ? { headers } : {}));

describe('proxy', () => {
  it('sends the root to Inicio', () => {
    expect(visit('/').headers.get('location')).toBe('http://localhost:3100/inicio');
  });

  it('tells the API who the visitor is, without a page policy', () => {
    vi.stubEnv('PROXY_SHARED_SECRET', SECRET);

    const response = visit('/api/v1/auth/login', { 'x-real-ip': '203.0.113.9', 'x-fitluz-client-ip': '1.2.3.4' });

    expect(forwarded(response, 'x-fitluz-client-ip')).toBe('203.0.113.9');
    expect(forwarded(response, 'x-fitluz-proxy-secret')).toBe(SECRET);
    expect(response.headers.get('content-security-policy')).toBeNull();
  });

  it('gives every page a policy with its own nonce, and Next the same one to write on its scripts', () => {
    const first = visit('/inicio');
    const second = visit('/inicio');
    const policy = first.headers.get('content-security-policy') ?? '';
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1] ?? '';

    expect(nonce.length).toBeGreaterThanOrEqual(20);
    expect(forwarded(first, 'content-security-policy')).toBe(policy);
    expect(forwarded(first, 'x-nonce')).toBe(nonce);
    expect(second.headers.get('content-security-policy')).not.toBe(policy);
    expect(forwarded(first, 'x-fitluz-proxy-secret')).toBeNull();
  });

  it('runs on the root, on the API and on pages, not on files or prefetches', () => {
    const [root, api, pages] = config.matcher;

    expect([root, api]).toEqual(['/', '/api/v1/:path*']);
    expect(pages).toEqual({
      source: '/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|logo-placeholder.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    });
  });
});
