import { Router } from 'express';
import { createAuthServices, createPatientServices } from '../config/container';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { createProtect } from '../middlewares/authGuards';
import { createAuthRouter } from './authRoutes';
import { createPatientRouter } from './patientRoutes';
import { createPrivacyNoticeRouter } from './privacyNoticeRoutes';
import { createPublicRouter } from './publicRoutes';
import { createSettingsRouter } from './settingsRoutes';
import { createTagRouter } from './tagRoutes';

type ApiRouterDeps = {
  env: Env;
  logger: Logger;
};

// Mount point for the business routers. Everything mounted here sits behind the full security chain.
// Each private router starts with `protect`; /public is the only mount without a session.
const createApiRouter = ({ env, logger }: ApiRouterDeps): Router => {
  const { authService, audit } = createAuthServices({ env, logger });
  const { settingsService, tagService, patientService, privacyNoticeService, consentService } = createPatientServices({
    env,
    logger,
    audit,
  });
  const protect = createProtect({ authService });
  const router = Router();
  router.use('/auth', createAuthRouter({ authService, env }));
  router.use('/public', createPublicRouter({ consentService, env }));
  router.use('/settings', createSettingsRouter({ settingsService, protect }));
  router.use('/tags', createTagRouter({ tagService, protect }));
  router.use('/patients', createPatientRouter({ patientService, consentService, protect }));
  router.use('/privacy-notices', createPrivacyNoticeRouter({ privacyNoticeService, protect }));
  return router;
};

export { createApiRouter };
