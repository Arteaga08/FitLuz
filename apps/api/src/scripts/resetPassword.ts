import { readAdminCredentials } from '../utils/adminCredentials';
import { runAdminScript } from './runAdminScript';

// Sets a new password and closes every open session. Input: ADMIN_EMAIL and ADMIN_PASSWORD (the new one).
void runAdminScript(async ({ adminAccountService }) => {
  await adminAccountService.resetPassword(readAdminCredentials(process.env));
  return 'Listo: la contraseña cambió y se cerraron todas las sesiones abiertas.';
});
