import { readAdminCredentials } from '../utils/adminCredentials';
import { runAdminScript } from './runAdminScript';

// Creates the single account. Input: ADMIN_EMAIL and ADMIN_PASSWORD.
void runAdminScript(async ({ adminAccountService }) => {
  await adminAccountService.createAdmin(readAdminCredentials(process.env));
  return 'Listo: la cuenta quedó creada. Al iniciar sesión por primera vez configurará su app de autenticación.';
});
