import type { NextConfig } from 'next';
import { getApiOrigin } from './src/lib/config';

const nextConfig: NextConfig = {
  transpilePackages: ['@app/shared'],
  // The development badge sits on top of the dock on phone widths.
  devIndicators: false,
  // Hosts other than localhost that may open `next dev`, such as a phone on the local network: without it the page never hydrates.
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(',').map((host) => host.trim()).filter(Boolean) ?? [],
  // Stops `next dev` from writing instructions for AI assistants (AGENTS.md) into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The API is served from the web's own origin, so its SameSite=strict cookies keep working.
  // Invitation and consent tokens are part of the address: they must not travel to another site as the referrer.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
      ],
    },
    { source: '/mi-libreta/invitacion/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    { source: '/consentimiento/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
  ],
  rewrites: async () => [{ source: '/api/v1/:path*', destination: `${getApiOrigin()}/api/v1/:path*` }],
};

export default nextConfig;
