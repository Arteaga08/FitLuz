import { Router } from 'express';
import { createAuthServices, createPatientServices, createTrackingServices } from '../config/container';
import type { Env } from '../config/env';
import type { Logger } from '../config/logger';
import { EXPORT_RATE_LIMIT } from '../config/tracking';
import { createProtect } from '../middlewares/authGuards';
import { createRateLimiter } from '../middlewares/rateLimit';
import { createAuthRouter } from './authRoutes';
import { createMeasurementRouter } from './measurementRoutes';
import { createMetricDefinitionRouter } from './metricDefinitionRoutes';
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
  // Tracking goes first: deleting a patient purges their measurements through measurementService.
  const { metricDefinitionService, measurementService, trackingReportService } = createTrackingServices({ env, logger, audit });
  const { settingsService, tagService, patientService, patientExportService, privacyNoticeService, consentService } =
    createPatientServices({
      env,
      logger,
      audit,
      cascades: [{ name: 'measurements', run: measurementService.purgeForPatient }],
    });
  const protect = createProtect({ authService });
  // One limiter shared by both CSV exports: they count against the same 10 per window.
  const exportLimiter = createRateLimiter({
    ...EXPORT_RATE_LIMIT,
    enabled: env.rateLimitEnabled,
    message: 'Hiciste varias descargas seguidas. Espera unos minutos e intenta de nuevo.',
  });
  const router = Router();
  router.use('/auth', createAuthRouter({ authService, env }));
  router.use('/public', createPublicRouter({ consentService, env }));
  router.use('/settings', createSettingsRouter({ settingsService, protect }));
  router.use('/tags', createTagRouter({ tagService, protect }));
  router.use('/metric-definitions', createMetricDefinitionRouter({ metricDefinitionService, protect }));
  // Before /patients: /patients/:id/measurements must not be swallowed by the patient router.
  router.use(
    '/patients/:id/measurements',
    createMeasurementRouter({ measurementService, trackingReportService, protect, exportLimiter }),
  );
  router.use('/patients', createPatientRouter({ patientService, consentService, patientExportService, protect, exportLimiter }));
  router.use('/privacy-notices', createPrivacyNoticeRouter({ privacyNoticeService, protect }));
  return router;
};

export { createApiRouter };
