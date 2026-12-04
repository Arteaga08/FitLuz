import { Router } from 'express';
import { createAuthServices } from '../config/container';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { createAuthRouter } from './authRoutes';

type ApiRouterDeps = {
  env: Env;
  logger: Logger;
};

// Mount point for the business routers. Each milestone (B2 patients, ...) registers its router here;
// everything mounted here sits behind the full security chain. Private routers start with router.use(protect).
const createApiRouter = ({ env, logger }: ApiRouterDeps): Router => {
  const { authService } = createAuthServices({ env, logger });
  const router = Router();
  router.use('/auth', createAuthRouter({ authService, env }));
  return router;
};

export { createApiRouter };
