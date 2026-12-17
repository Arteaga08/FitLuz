// Sent by the web, which sits in front of the API: the visitor IP, and the secret that proves who is saying it.
// The web declares the same two names (apps/web/src/lib/security/forwardClient.ts).
const CLIENT_IP_HEADER = 'x-fitluz-client-ip';
const PROXY_SECRET_HEADER = 'x-fitluz-proxy-secret';

export { CLIENT_IP_HEADER, PROXY_SECRET_HEADER };
