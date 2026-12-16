import { getClientIpHeader, getProxySecret } from '@/lib/config';

// Server only. The API declares the same two names (apps/api/src/config/proxy.ts).
const CLIENT_IP_HEADER = 'x-fitluz-client-ip';
const PROXY_SECRET_HEADER = 'x-fitluz-proxy-secret';

// What tells the API who the visitor is. Empty without a secret (development only).
const trustedClientHeaders = (incoming: Pick<Headers, 'get'>): Record<string, string> => {
  const secret = getProxySecret();
  if (!secret) return {};
  const ip = incoming.get(getClientIpHeader())?.trim();
  return { [PROXY_SECRET_HEADER]: secret, ...(ip ? { [CLIENT_IP_HEADER]: ip } : {}) };
};

// The headers of a request on its way to the API: whatever the visitor wrote in ours is dropped first.
const forwardClient = (incoming: Headers): Headers => {
  const headers = new Headers(incoming);
  headers.delete(CLIENT_IP_HEADER);
  headers.delete(PROXY_SECRET_HEADER);
  for (const [name, value] of Object.entries(trustedClientHeaders(incoming))) headers.set(name, value);
  return headers;
};

export { forwardClient, trustedClientHeaders };
