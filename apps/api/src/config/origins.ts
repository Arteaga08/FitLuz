import type { Env } from './env';

const DEV_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

// Single source of truth shared by CORS and verifyOrigin so they never drift.
const getAllowedOrigins = (env: Pick<Env, 'clientUrl' | 'nodeEnv'>): string[] => {
  const origins = [new URL(env.clientUrl).origin];
  if (env.nodeEnv !== 'production') origins.push(...DEV_ORIGINS);
  return [...new Set(origins)];
};

export { getAllowedOrigins };
