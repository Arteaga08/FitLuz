import { Router } from 'express';
import {
  createAuthServices,
  createCalendarServices,
  createLibraryServices,
  createNotebookServices,
  createPatientServices,
  createPlanServices,
  createPortalServices,
  createReminderServices,
  createReportServices,
  createTrackingServices,
  createWorkoutServices,
} from '../config/container';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { UPLOAD_RATE_LIMIT } from '../config/library';
import { PDF_RATE_LIMIT } from '../config/pdf';
import { EXPORT_RATE_LIMIT } from '../config/tracking';
import { createPdfController } from '../controllers/pdfController';
import { createStorage } from '../integrations/storage/createStorage';
import { createVideoStorage } from '../integrations/videoStorage/createVideoStorage';
import { FAKE_BUCKET_PATH } from '../integrations/videoStorage/stubVideoStorage';
import type { StubVideoStorage } from '../integrations/videoStorage/stubVideoStorage';
import type { VideoStorage } from '../integrations/videoStorage/videoStoragePort';
import { createProtect } from '../middlewares/authGuards';
import { createRateLimiter } from '../middlewares/rateLimit';
import {
  createDietTemplateSchema,
  createRoutineTemplateSchema,
  updateDietTemplateSchema,
  updateRoutineTemplateSchema,
} from '../validators/templateValidators';
import { createAuthRouter } from './authRoutes';
import { createCalendarEventRouter } from './calendarEventRoutes';
import { createCalendarLabelRouter } from './calendarLabelRoutes';
import { createChargeRouter } from './chargeRoutes';
import { createFakeVideoBucketRouter } from './fakeVideoBucketRoutes';
import { createExerciseRouter } from './exerciseRoutes';
import { createFoodRouter } from './foodRoutes';
import { createLibraryTermRouter } from './libraryTermRoutes';
import { createMeRouter } from './meRoutes';
import { createMeasurementRouter } from './measurementRoutes';
import { createMetricDefinitionRouter } from './metricDefinitionRoutes';
import { createOverviewRouter } from './overviewRoutes';
import { createPatientBalanceRouter, createPatientEventRouter } from './patientEventRoutes';
import { createPatientPortalRouter } from './patientPortalRoutes';
import { createPatientPlanRouter } from './patientPlanRoutes';
import { createPatientRouter } from './patientRoutes';
import { createPlanRouter } from './planRoutes';
import { createPortalRouter } from './portalRoutes';
import { createPrivacyNoticeRouter } from './privacyNoticeRoutes';
import { createPublicRouter } from './publicRoutes';
import { createSettingsRouter } from './settingsRoutes';
import { createTagRouter } from './tagRoutes';
import { createTelegramRouter } from './telegramRoutes';
import { createTemplateRouter } from './templateRoutes';
import { createWorkoutLogRouter } from './workoutLogRoutes';
import { createWorkoutVideoRouter } from './workoutVideoRoutes';
import { createPortalSummaryService } from '../services/portalSummaryService';

type ApiRouterDeps = {
  env: Env;
  logger: Logger;
  // Tests hand in a stub they can read; otherwise it is built from the environment.
  videoStorage?: VideoStorage | StubVideoStorage;
};

const isStubVideoStorage = (storage: VideoStorage | StubVideoStorage): storage is StubVideoStorage => 'bucket' in storage;

// Mount point for the business routers. Everything mounted here sits behind the full security chain.
// Each private router starts with `protect`; /public is the only mount without a session.
const createApiRouter = ({ env, logger, videoStorage = createVideoStorage({ env, logger }) }: ApiRouterDeps): Router => {
  const { authService, audit } = createAuthServices({ env, logger });
  // Tracking, library, plans and the calendar go before the patients: deleting a patient purges their measurements,
  // plans and calendar events.
  const { metricDefinitionService, measurementService, trackingReportService } = createTrackingServices({ env, logger, audit });
  const storage = createStorage({ env, logger });
  const { categoryService, equipmentService, exerciseService, exerciseImageService, foodService, settingsLogoService } =
    createLibraryServices({ storage, logger, audit });
  const { routineTemplateService, dietTemplateService, planService, planLifecycle, planContent } = createPlanServices({ env, logger, audit, exercises: exerciseService, foods: foodService });
  const { portalInvitationService, portalAuthService, portalRoutineService, portalPlanService, portalAccessClosure } = createPortalServices({ env, audit, plans: planService });
  const { ownerRoutineService, ownerWorkoutLogService } = createNotebookServices({ env, logger, audit, content: planContent, exercises: exerciseService });
  const { calendarLabelService, calendarEventService, appointmentLifecycle, chargeService } = createCalendarServices({ env, logger, audit, portalAccess: portalAccessClosure });
  const { workoutLogService, workoutVideoService, workoutVideoExpiry } = createWorkoutServices({ env, logger, audit, plans: planService, videoStorage });
  const { settingsService, tagService, patientService, patientExportService, privacyNoticeService, consentService } =
    createPatientServices({
      env,
      logger,
      audit,
      portalAccess: portalAccessClosure,
      cascades: [
        { name: 'measurements', run: measurementService.purgeForPatient },
        { name: 'plans', run: planService.purgeForPatient },
        { name: 'calendarEvents', run: calendarEventService.purgeForPatient },
        { name: 'portalAccess', run: portalInvitationService.purgeForPatient },
        { name: 'workoutLogs', run: workoutLogService.purgeForPatient },
        { name: 'workoutVideos', run: workoutVideoExpiry.purgeForPatient },
      ],
    });
  const { telegramLinkService, telegramWebhookService, whatsappLinkService } = createReminderServices({ env, logger, audit });
  const { planPdfService, patientRecordPdfService, trackingPdfService, overviewService } = createReportServices({
    logger,
    audit,
    patients: patientService,
    plans: planService,
    measurements: measurementService,
    metrics: metricDefinitionService,
    events: calendarEventService,
    charges: chargeService,
  });
  const pdfController = createPdfController({ planPdfService, patientRecordPdfService, trackingPdfService });
  const protect = createProtect({ authService });
  // One limiter shared by both CSV exports: they count against the same 10 per window.
  const exportLimiter = createRateLimiter({
    ...EXPORT_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    message: 'Hiciste varias descargas seguidas. Espera unos minutos e intenta de nuevo.',
  });
  // One limiter shared by the exercise photo and the logo uploads: they count against the same 20 per window.
  const uploadLimiter = createRateLimiter({
    ...UPLOAD_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    message: 'Subiste varias imágenes seguidas. Espera unos minutos e intenta de nuevo.',
  });
  // One limiter shared by the three PDF downloads.
  const pdfLimiter = createRateLimiter({
    ...PDF_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    message: 'Generaste varios PDF seguidos. Espera unos minutos e intenta de nuevo.',
  });
  const router = Router();
  router.use('/auth', createAuthRouter({ authService, env }));
  router.use('/public', createPublicRouter({ consentService, env }));
  router.use(
    '/portal',
    createPortalRouter({
      portalAuthService,
      portalRoutineService,
      portalPlanService,
      planPdfService,
      portalSummaryService: createPortalSummaryService({ measurements: measurementService, workouts: workoutLogService }),
      workoutLogService,
      workoutVideoService,
      env,
    }),
  );
  // The fake bucket takes the PUTs of the stub storage. With real credentials, or in production, the route does not exist.
  if (isStubVideoStorage(videoStorage) && !env.videoStorage && env.nodeEnv !== 'production') {
    router.use(FAKE_BUCKET_PATH, createFakeVideoBucketRouter({ storage: videoStorage }));
  }
  router.use('/me', createMeRouter({ ownerRoutineService, ownerWorkoutLogService, protect }));
  router.use('/settings', createSettingsRouter({ settingsService, settingsLogoService, protect, uploadLimiter }));
  router.use(
    '/exercise-categories',
    createLibraryTermRouter({
      service: categoryService,
      protect,
      messages: { listed: 'Categorías cargadas.', created: 'Categoría creada.', saved: 'Categoría guardada.' },
    }),
  );
  router.use(
    '/exercise-equipment',
    createLibraryTermRouter({
      service: equipmentService,
      protect,
      messages: { listed: 'Equipos cargados.', created: 'Equipo creado.', saved: 'Equipo guardado.' },
    }),
  );
  router.use('/exercises', createExerciseRouter({ exerciseService, exerciseImageService, protect, uploadLimiter }));
  router.use('/foods', createFoodRouter({ foodService, protect }));
  router.use('/tags', createTagRouter({ tagService, protect }));
  router.use('/metric-definitions', createMetricDefinitionRouter({ metricDefinitionService, protect }));
  // Before /patients: /patients/:id/measurements must not be swallowed by the patient router.
  router.use(
    '/patients/:id/measurements',
    createMeasurementRouter({ measurementService, trackingReportService, pdfController, protect, exportLimiter, pdfLimiter }),
  );
  router.use('/patients/:id/workout-logs', createWorkoutLogRouter({ workoutLogService, protect }));
  router.use('/patients/:id/workout-videos', createWorkoutVideoRouter({ workoutVideoService, protect }));
  router.use('/patients/:id/portal-access', createPatientPortalRouter({ portalInvitationService, protect }));
  // Same reason: /patients/:id/plans must not be swallowed by the patient router.
  router.use('/patients/:id/plans', createPatientPlanRouter({ planService, planLifecycle, protect }));
  // Same reason: /patients/:id/events and /patients/:id/balance.
  router.use('/patients/:id/events', createPatientEventRouter({ calendarEventService, appointmentLifecycle, protect }));
  router.use('/patients/:id/balance', createPatientBalanceRouter({ chargeService, protect }));
  router.use(
    '/patients',
    createPatientRouter({ patientService, consentService, patientExportService, pdfController, protect, exportLimiter, pdfLimiter }),
  );
  router.use('/calendar-labels', createCalendarLabelRouter({ calendarLabelService, protect }));
  router.use('/calendar-events', createCalendarEventRouter({ calendarEventService, appointmentLifecycle, whatsappLinkService, protect }));
  router.use(
    '/telegram',
    createTelegramRouter({
      telegramLinkService,
      telegramWebhookService,
      protect,
      webhookSecret: env.telegram?.webhookSecret ?? null,
      rateLimitEnabled: env.rateLimitEnabled,
    }),
  );
  router.use('/charges', createChargeRouter({ chargeService, protect }));
  router.use('/overview', createOverviewRouter({ overviewService, protect }));
  router.use('/plans', createPlanRouter({ planService, planLifecycle, pdfController, protect, pdfLimiter }));
  router.use(
    '/routine-templates',
    createTemplateRouter({
      service: routineTemplateService,
      protect,
      schemas: { create: createRoutineTemplateSchema, update: updateRoutineTemplateSchema },
    }),
  );
  router.use(
    '/diet-templates',
    createTemplateRouter({
      service: dietTemplateService,
      protect,
      schemas: { create: createDietTemplateSchema, update: updateDietTemplateSchema },
    }),
  );
  router.use('/privacy-notices', createPrivacyNoticeRouter({ privacyNoticeService, protect }));
  return router;
};

export { createApiRouter };
