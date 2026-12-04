import { AuditLog } from '../models/AuditLog';
import { createAdminAccountService } from '../services/adminAccountService';
import { createAuditService } from '../services/auditService';
import { createAuthService } from '../services/authService';
import { createJwtService } from '../services/jwtService';
import { createSessionService } from '../services/sessionService';
import { createTotpService } from '../services/totpService';
import { createFieldCipher } from '../utils/fieldCipher';
import type { Env } from './env';
import type { Logger } from './logger';

type AuthServicesDeps = {
  env: Pick<Env, 'jwtSecret' | 'encryptionKey' | 'appName'>;
  logger: Pick<Logger, 'error'>;
};

// The one place where the auth services are wired together. Nothing here touches the database until a request
// (or a script) uses a service. The admin scripts and the HTTP routes share the exact same instances.
const createAuthServices = ({ env, logger }: AuthServicesDeps) => {
  const audit = createAuditService({ write: (entry) => AuditLog.create(entry), logger });
  const jwt = createJwtService({ env });
  const sessions = createSessionService({ audit });
  const totp = createTotpService({ cipher: createFieldCipher(env.encryptionKey, 'totp'), issuer: env.appName, audit });
  const authService = createAuthService({ jwt, sessions, totp, audit });
  const adminAccountService = createAdminAccountService({ sessions, audit });
  return { authService, adminAccountService, audit };
};

export { createAuthServices };
