// Server-only: where the API lives. The browser always calls its own origin (see next.config.ts).
const DEV_API_ORIGIN = 'http://127.0.0.1:4000';

const getApiOrigin = (): string => {
  const origin = process.env.API_ORIGIN;
  if (origin) return new URL(origin).origin;
  if (process.env.NODE_ENV === 'production') throw new Error('Missing required env var: API_ORIGIN');
  return DEV_API_ORIGIN;
};

export { getApiOrigin };
