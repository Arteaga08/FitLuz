import { Router } from 'express';
import { ACCOUNT_RATE_LIMIT, LOGIN_RATE_LIMIT } from '../config/auth';
import type { Env } from '../config/env';
import { createAuthController } from '../controllers/authController';
import { createProtect, createRequireChallenge } from '../middlewares/authGuards';
import { createRateLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import type { AuthService } from '../services/authService';
import { codeSchema, loginSchema } from '../validators/authValidators';

type AuthRoutesDeps = {
  authService: AuthService;
  env: Pick<Env, 'cookieSecure' | 'rateLimitEnabled'>;
};

const createAuthRouter = ({ authService, env }: AuthRoutesDeps): Router => {
  const router = Router();
  const controller = createAuthController({ authService, env });
  const protect = createProtect({ authService });
  const requireVerifyChallenge = createRequireChallenge({ authService }, '2fa_challenge');
  const requireEnrollChallenge = createRequireChallenge({ authService }, '2fa_enroll');

  // One limiter instance on purpose: login, code verification and enrollment share the same failed-attempt counter.
  const attemptsLimiter = createRateLimiter({
    ...LOGIN_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    skipSuccessfulRequests: true,
    message: 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.',
  });

  // Runs after validate, so the email is already normalized. Unknown emails count the same: nothing is revealed.
  const accountLimiter = createRateLimiter({
    ...ACCOUNT_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => String(req.body.email),
    message: 'Demasiados intentos fallidos. Espera una hora e intenta de nuevo.',
  });

  // Responses here can carry a TOTP secret or session state: never cache them.
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/login', attemptsLimiter, validate(loginSchema), accountLimiter, controller.login);
  router.post('/2fa/verify', attemptsLimiter, requireVerifyChallenge, validate(codeSchema), controller.verifyTwoFactor);
  router.post('/2fa/setup', requireEnrollChallenge, controller.setupTwoFactor);
  router.post('/2fa/enable', attemptsLimiter, requireEnrollChallenge, validate(codeSchema), controller.enableTwoFactor);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', protect, controller.me);

  return router;
};

export { createAuthRouter };
