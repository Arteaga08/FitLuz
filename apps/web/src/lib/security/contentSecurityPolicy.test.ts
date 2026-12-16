import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy } from './contentSecurityPolicy';

const directives = (nodeEnv: string): Map<string, string> =>
  new Map(
    buildContentSecurityPolicy('abc123', nodeEnv)
      .split('; ')
      .map((directive) => {
        const [name = '', ...values] = directive.split(' ');
        return [name, values.join(' ')];
      }),
  );

describe('content security policy', () => {
  it('runs only the scripts that carry the nonce of this answer', () => {
    expect(directives('production').get('script-src')).toBe("'self' 'nonce-abc123' 'strict-dynamic'");
  });

  it('lets in only the photos of Cloudinary and the videos of R2', () => {
    const policy = directives('production');

    expect(policy.get('default-src')).toBe("'self'");
    expect(policy.get('img-src')).toBe("'self' data: blob: https://res.cloudinary.com");
    expect(policy.get('media-src')).toBe("'self' blob: https://*.r2.cloudflarestorage.com");
    expect(policy.get('connect-src')).toBe("'self' https://*.r2.cloudflarestorage.com");
    expect(policy.get('object-src')).toBe("'none'");
    expect(policy.get('base-uri')).toBe("'self'");
    expect(policy.get('form-action')).toBe("'self'");
    expect(policy.get('frame-ancestors')).toBe("'none'");
    expect(policy.has('upgrade-insecure-requests')).toBe(true);
  });

  it('allows in development what next dev and the video stub need, and nothing of it in production', () => {
    const policy = directives('development');

    expect(policy.get('script-src')).toContain("'unsafe-eval'");
    // The stub signs addresses on the API port, over http.
    expect(policy.get('connect-src')).toContain('http:');
    expect(policy.get('media-src')).toContain('http:');
    expect(policy.has('upgrade-insecure-requests')).toBe(false);
    expect(buildContentSecurityPolicy('n', 'production')).not.toMatch(/unsafe-eval|http:(?!\/)/);
  });
});
