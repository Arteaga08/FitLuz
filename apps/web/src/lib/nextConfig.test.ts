// @vitest-environment node
import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';

describe('next config', () => {
  // The proxy matches /api/v1 with its case. A rewrite that ignores it would forward /API/v1 without the visitor IP.
  it('matches routes with their case, as the proxy does', () => {
    expect(nextConfig.experimental?.caseSensitiveRoutes).toBe(true);
  });
});
