// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '../next.config';

afterEach(() => vi.unstubAllEnvs());

// Later entries win over earlier ones for the same header, like in Next.
const headersFor = async (source: string): Promise<Record<string, string>> => {
  const entries = (await nextConfig.headers?.()) ?? [];
  return Object.fromEntries(
    entries.filter((entry) => ['/:path*', source].includes(entry.source)).flatMap((entry) => entry.headers.map(({ key, value }) => [key, value])),
  );
};

describe('web headers', () => {
  it('protects every page and allows the camera and the microphone of the recorder only', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect(await headersFor('/:path*')).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    });
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it('asks for https only in production', async () => {
    expect(await headersFor('/:path*')).not.toHaveProperty('Strict-Transport-Security');
  });

  it.each(['/mi-libreta/invitacion/:token', '/consentimiento/:token'])('sends no referrer from %s', async (source) => {
    expect((await headersFor(source))['Referrer-Policy']).toBe('no-referrer');
  });
});
