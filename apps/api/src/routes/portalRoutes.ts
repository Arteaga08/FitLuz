import { Router } from 'express';
import type { Env } from '../config/env';
import { PDF_RATE_LIMIT } from '../config/pdf';
import { PORTAL_LINK_LOOKUP_RATE_LIMIT, PORTAL_RATE_LIMIT } from '../config/portal';
import { WORKOUT_VIDEO_UPLOAD_RATE_LIMIT } from '../config/workoutVideo';
import { createPortalController } from '../controllers/portalController';
import { createPortalPlanController } from '../controllers/portalPlanController';
import { createPortalSummaryController } from '../controllers/portalSummaryController';
import { createPortalWorkoutController } from '../controllers/portalWorkoutController';
import { createPortalWorkoutVideoController } from '../controllers/portalWorkoutVideoController';
import { createPortalProtect } from '../middlewares/portalGuards';
import { createRateLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import type { PlanPdfService } from '../services/planPdfService';
import type { PortalAuthService } from '../services/portalAuthService';
import type { PortalPlanService } from '../services/portalPlanService';
import type { PortalRoutineService } from '../services/portalRoutineService';
import type { PortalSummaryService } from '../services/portalSummaryService';
import type { WorkoutLogService } from '../services/workoutLogService';
import type { WorkoutVideoService } from '../services/workoutVideoService';
import { portalPinSchema, portalWeekSchema } from '../validators/portalValidators';
import { objectIdParam } from '../middlewares/objectIdParam';
import { requestVideoUploadSchema } from '../validators/workoutVideoValidators';
import { saveWorkoutLogSchema, workoutRangeQuerySchema, workoutSessionQuerySchema } from '../validators/workoutLogValidators';
import { noStore } from './noStore';

type PortalRoutesDeps = {
  portalAuthService: PortalAuthService;
  portalRoutineService: PortalRoutineService;
  portalPlanService: PortalPlanService;
  planPdfService: PlanPdfService;
  portalSummaryService: PortalSummaryService;
  workoutLogService: WorkoutLogService;
  workoutVideoService: WorkoutVideoService;
  env: Pick<Env, 'cookieSecure' | 'rateLimitEnabled'>;
};

// The patient side. No route takes a patient id: it always comes from the patient's own session.
const createPortalRouter = ({
  portalAuthService,
  portalRoutineService,
  portalPlanService,
  planPdfService,
  portalSummaryService,
  workoutLogService,
  workoutVideoService,
  env,
}: PortalRoutesDeps): Router => {
  const router = Router();
  const controller = createPortalController({ portalAuthService, portalRoutineService, env });
  const workout = createPortalWorkoutController({ workoutLogService });
  const video = createPortalWorkoutVideoController({ workoutVideoService });
  const plan = createPortalPlanController({ portalPlanService, planPdfService });
  const summary = createPortalSummaryController({ portalSummaryService });
  // Same budget as the owner's PDF downloads, counted apart: a patient never uses up hers.
  const pdfLimiter = createRateLimiter({
    ...PDF_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    message: 'Generaste varios PDF seguidos. Espera unos minutos e intenta de nuevo.',
  });
  // Counted per patient, not per IP: a gym wifi is one IP. It sits after the session check, before the validation, so
  // a client that keeps sending bad requests runs out too.
  const videoUploadLimiter = createRateLimiter({
    ...WORKOUT_VIDEO_UPLOAD_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    keyGenerator: (req) => req.portal?.patientId ?? 'no-session',
    message: 'Pediste subir varios videos seguidos. Espera unos minutos e intenta de nuevo.',
  });
  const portalProtect = createPortalProtect({ portalAuthService });
  const linkLimiter = createRateLimiter({
    ...PORTAL_LINK_LOOKUP_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    skipSuccessfulRequests: true,
    message: 'Abriste varios enlaces que no sirven. Espera 15 minutos e intenta de nuevo.',
  });
  // Shared by invitation and PIN: the same failed-attempt counter per IP, besides the lock per access.
  const attemptsLimiter = createRateLimiter({
    ...PORTAL_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    skipSuccessfulRequests: true,
    message: 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.',
  });

  router.use(noStore);
  router.get('/invitations/:token', linkLimiter, controller.lookupLink);
  router.post('/invitations/:token/login', attemptsLimiter, validate(portalPinSchema), controller.loginWithLink);
  router.post('/invitations/:token/accept', attemptsLimiter, validate(portalPinSchema), controller.acceptInvitation);
  router.post('/login', attemptsLimiter, validate(portalPinSchema), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', portalProtect, controller.me);
  router.get('/week', portalProtect, validate(portalWeekSchema, 'query'), controller.week);
  router.get('/plan', portalProtect, plan.get);
  router.get('/plan/pdf', portalProtect, pdfLimiter, plan.pdf);
  router.get('/summary', portalProtect, summary.get);
  router.get('/workout-logs', portalProtect, validate(workoutRangeQuerySchema, 'query'), workout.list);
  router.get('/workout-logs/:date', portalProtect, validate(workoutSessionQuerySchema, 'query'), workout.get);
  router.put(
    '/workout-logs/:date',
    portalProtect,
    validate(workoutSessionQuerySchema, 'query'),
    validate(saveWorkoutLogSchema),
    workout.save,
  );
  router.post(
    '/workout-logs/:logId/videos',
    portalProtect,
    objectIdParam('logId'),
    videoUploadLimiter,
    validate(requestVideoUploadSchema),
    video.requestUpload,
  );
  router.post('/workout-videos/:videoId/confirm', portalProtect, objectIdParam('videoId'), video.confirm);
  router.get('/workout-videos/:videoId/url', portalProtect, objectIdParam('videoId'), video.readUrl);
  router.delete('/workout-videos/:videoId', portalProtect, objectIdParam('videoId'), video.remove);

  return router;
};

export { createPortalRouter };
