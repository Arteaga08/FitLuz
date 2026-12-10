import type { NextConfig } from 'next';
import { getApiOrigin } from './src/lib/config';

const nextConfig: NextConfig = {
  transpilePackages: ['@app/shared'],
  // The development badge sits on top of the dock on phone widths.
  devIndicators: false,
  // Stops `next dev` from writing instructions for AI assistants (AGENTS.md) into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The API is served from the web's own origin, so its SameSite=strict cookies keep working.
  rewrites: async () => [{ source: '/api/v1/:path*', destination: `${getApiOrigin()}/api/v1/:path*` }],
};

export default nextConfig;
