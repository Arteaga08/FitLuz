import { Router } from 'express';
import type { Env } from '../config/env';
import { PORTAL_RATE_LIMIT } from '../config/portal';
import { createPortalController } from '../controllers/portalController';
import { createPortalProtect } from '../middlewares/portalGuards';
import { createRateLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import type { PortalAuthService } from '../services/portalAuthService';
import type { PortalRoutineService } from '../services/portalRoutineService';
import { portalPinSchema, portalWeekSchema } from '../validators/portalValidators';
import { noStore } from './noStore';

type PortalRoutesDeps = {
  portalAuthService: PortalAuthService;
  portalRoutineService: PortalRoutineService;
  env: Pick<Env, 'cookieSecure' | 'rateLimitEnabled'>;
};

// The patient side. No route takes a patient id: it always comes from the patient's own session.
const createPortalRouter = ({ portalAuthService, portalRoutineService, env }: PortalRoutesDeps): Router => {
  const router = Router();
  const controller = createPortalController({ portalAuthService, portalRoutineService, env });
  const portalProtect = createPortalProtect({ portalAuthService });
  // Shared by invitation and PIN: the same failed-attempt counter per IP, besides the lock per access.
  const attemptsLimiter = createRateLimiter({
    ...PORTAL_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    skipSuccessfulRequests: true,
    message: 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.',
  });

  router.use(noStore);
  router.post('/invitations/:token/accept', attemptsLimiter, validate(portalPinSchema), controller.acceptInvitation);
  router.post('/login', attemptsLimiter, validate(portalPinSchema), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', portalProtect, controller.me);
  router.get('/week', portalProtect, validate(portalWeekSchema, 'query'), controller.week);

  return router;
};

export { createPortalRouter };
