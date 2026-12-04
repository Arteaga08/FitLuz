import { Router } from 'express';
import { PUBLIC_RATE_LIMIT } from '../config/patients';
import type { Env } from '../config/env';
import { createPublicConsentController } from '../controllers/publicConsentController';
import { createRateLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import type { ConsentService } from '../services/consentService';
import { acceptConsentSchema } from '../validators/consentValidators';
import { noStore } from './noStore';

type PublicRoutesDeps = { consentService: ConsentService; env: Pick<Env, 'rateLimitEnabled'> };

// The only routes without a session. One limiter for all of them, and nothing about the patient in any response.
const createPublicRouter = ({ consentService, env }: PublicRoutesDeps): Router => {
  const router = Router();
  const controller = createPublicConsentController({ consentService });
  router.use(
    noStore,
    createRateLimiter({ ...PUBLIC_RATE_LIMIT, enabled: env.rateLimitEnabled }),
  );
  router.get('/privacy-notice', controller.notice);
  router.get('/consent/:token', controller.preview);
  router.post('/consent/:token', validate(acceptConsentSchema), controller.accept);
  return router;
};

export { createPublicRouter };
