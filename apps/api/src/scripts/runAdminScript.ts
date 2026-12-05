import { createAuthServices } from '../config/container';
import type { AdminAccountService } from '../services/adminAccountService';
import { runScript } from './runScript';

type AdminScriptContext = { adminAccountService: AdminAccountService };
// Returns the success message printed for the operator.
type AdminScriptTask = (context: AdminScriptContext) => Promise<string>;

// The account scripts: the generic shell plus the admin account service.
const runAdminScript = (task: AdminScriptTask): Promise<void> =>
  runScript(async ({ env, logger }) => {
    const { adminAccountService } = createAuthServices({ env, logger });
    return task({ adminAccountService });
  });

export { runAdminScript };
export type { AdminScriptContext, AdminScriptTask };
