import { connectDb, disconnectDb } from '../config/db';
import { createAuthServices } from '../config/container';
import { loadEnv } from '../config/env';
import type { Env } from '../config/env';
import { loadEnvFile } from '../config/loadEnvFile';
import { createLogger } from '../config/logger';
import type { AdminAccountService } from '../services/adminAccountService';
import { AppError } from '../utils/AppError';

type AdminScriptContext = { adminAccountService: AdminAccountService };
// Returns the success message printed for the operator.
type AdminScriptTask = (context: AdminScriptContext) => Promise<string>;

// Shared shell of the admin scripts: load config, connect, run one task, report, disconnect and exit
// with a meaningful code. Reads the same environment as the server (loadEnv fails fast if it is incomplete).
const runAdminScript = async (task: AdminScriptTask): Promise<void> => {
  let env: Env;
  try {
    loadEnvFile();
    env = loadEnv();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Invalid environment'}\n`);
    process.exit(1);
  }

  let exitCode = 0;
  try {
    const logger = createLogger(env);
    await connectDb(env, logger);
    const { adminAccountService } = createAuthServices({ env, logger });
    process.stdout.write(`${await task({ adminAccountService })}\n`);
  } catch (error) {
    exitCode = 1;
    const detail =
      error instanceof AppError
        ? error.message
        : `No pudimos completar la operación (${error instanceof Error ? error.name : 'error'}). Revisa la configuración e inténtalo de nuevo.`;
    process.stderr.write(`${detail}\n`);
  } finally {
    await disconnectDb().catch(() => undefined);
  }
  process.exit(exitCode);
};

export { runAdminScript };
export type { AdminScriptContext, AdminScriptTask };
