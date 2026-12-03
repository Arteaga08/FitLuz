import { existsSync } from 'node:fs';
import path from 'node:path';

// Loads .env.<NODE_ENV>.local if present. Existing process variables are never overridden.
const loadEnvFile = (): void => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const filePath = path.resolve(process.cwd(), `.env.${nodeEnv}.local`);
  if (existsSync(filePath)) process.loadEnvFile(filePath);
};

export { loadEnvFile };
