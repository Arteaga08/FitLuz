import { readAdminEmail } from '../utils/adminCredentials';
import { runAdminScript } from './runAdminScript';

// Removes the second factor and closes every open session. Input: ADMIN_EMAIL.
void runAdminScript(async ({ adminAccountService }) => {
  await adminAccountService.resetTwoFactor({ email: readAdminEmail(process.env) });
  return 'Listo: se quitó la verificación en dos pasos y se cerraron todas las sesiones. En su próximo inicio de sesión configurará una nueva.';
});
