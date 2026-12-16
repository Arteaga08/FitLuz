// Server-only: where the API lives. The browser always calls its own origin (see next.config.ts).
const DEV_API_ORIGIN = 'http://127.0.0.1:4000';

const getApiOrigin = (): string => {
  const origin = process.env.API_ORIGIN;
  if (origin) return new URL(origin).origin;
  if (process.env.NODE_ENV === 'production') throw new Error('Missing required env var: API_ORIGIN');
  return DEV_API_ORIGIN;
};

// Shared with the API: it only believes the visitor IP we send when this comes with it.
const getProxySecret = (): string | null => {
  const secret = process.env.PROXY_SHARED_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') throw new Error('Missing required env var: PROXY_SHARED_SECRET');
  return null;
};

// Where the platform in front of us writes the visitor IP: x-real-ip on Railway, cf-connecting-ip behind Cloudflare.
// Production has to name it: a header the platform does not overwrite lets any visitor write their own IP.
const getClientIpHeader = (): string => {
  const header = process.env.CLIENT_IP_HEADER?.trim();
  if (header) return header;
  if (process.env.NODE_ENV === 'production') throw new Error('Missing required env var: CLIENT_IP_HEADER');
  return 'x-real-ip';
};

export { getApiOrigin, getClientIpHeader, getProxySecret };
