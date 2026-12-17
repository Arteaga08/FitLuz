import type { NextConfig } from 'next';
import { getApiOrigin } from './src/lib/config';

const nextConfig: NextConfig = {
  transpilePackages: ['@app/shared'],
  // The development badge sits on top of the dock on phone widths.
  devIndicators: false,
  poweredByHeader: false,
  // Hosts other than localhost that may open `next dev`, such as a phone on the local network: without it the page never hydrates.
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(',').map((host) => host.trim()).filter(Boolean) ?? [],
  // Stops `next dev` from writing instructions for AI assistants (AGENTS.md) into the repo.
  agentRules: false,
  // caseSensitiveRoutes: proxy.ts matches /api/v1 with its case, so the rewrite must not take /API/v1 past it.
  experimental: { agentUpgrade: false, caseSensitiveRoutes: true },
  // The API is served from the web's own origin, so its SameSite=strict cookies keep working.
  // Invitation and consent tokens are part of the address: they must not travel to another site as the referrer.
  // The Content-Security-Policy of the pages carries a nonce, so it is set by proxy.ts.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        // The recorder of the workout log uses the camera; it records without sound.
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ...(process.env.NODE_ENV === 'production'
          ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
          : []),
      ],
    },
    { source: '/mi-libreta/invitacion/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    { source: '/consentimiento/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
  ],
  rewrites: async () => [{ source: '/api/v1/:path*', destination: `${getApiOrigin()}/api/v1/:path*` }],
};

export default nextConfig;
