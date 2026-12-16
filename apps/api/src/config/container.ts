import { AuditLog } from '../models/AuditLog';
import { createAdminAccountService } from '../services/adminAccountService';
import { createAuditService } from '../services/auditService';
import type { AuditService } from '../services/auditService';
import { createAppointmentLifecycle } from '../services/appointmentLifecycle';
import { createAuthService } from '../services/authService';
import { createCalendarDefaultsService } from '../services/calendarDefaultsService';
import { createCalendarEventCodec } from '../services/calendarEventCodec';
import { createCalendarEventService } from '../services/calendarEventService';
import type { CalendarEventService } from '../services/calendarEventService';
import { createCalendarLabelService } from '../services/calendarLabelService';
import { createChargeService } from '../services/chargeService';
import type { ChargeService } from '../services/chargeService';
import { createConsentService } from '../services/consentService';
import { PROVISIONAL_NOTICE } from './provisionalNotice';
import { createExerciseImageService } from '../services/exerciseImageService';
import { createExerciseService } from '../services/exerciseService';
import type { ExerciseService } from '../services/exerciseService';
import { createFoodService } from '../services/foodService';
import type { FoodService } from '../services/foodService';
import { createJwtService } from '../services/jwtService';
import { createLibraryDefaultsService } from '../services/libraryDefaultsService';
import { createCategoryService, createEquipmentService } from '../services/libraryTermService';
import { createMeasurementService } from '../services/measurementService';
import type { MeasurementService } from '../services/measurementService';
import { createMeasurementCodec } from '../services/measurementCodec';
import { createMetricDefinitionService } from '../services/metricDefinitionService';
import type { MetricDefinitionService } from '../services/metricDefinitionService';
import { createPatientExportService } from '../services/patientExportService';
import { createPatientService } from '../services/patientService';
import type { PatientCascade, PatientService } from '../services/patientService';
import { createPlanCodec } from '../services/planCodec';
import { createOwnerRoutineService } from '../services/ownerRoutineService';
import { createOwnerWorkoutLogCodec } from '../services/ownerWorkoutLogCodec';
import { createOwnerWorkoutLogService } from '../services/ownerWorkoutLogService';
import { createPlanContent } from '../services/planContent';
import type { PlanContentBuilder } from '../services/planContent';
import { createPlanLifecycle } from '../services/planLifecycle';
import { createPlanService } from '../services/planService';
import type { PlanService } from '../services/planService';
import { createWorkoutLogCodec } from '../services/workoutLogCodec';
import { createWorkoutLogService } from '../services/workoutLogService';
import { createWorkoutVideoReader } from '../services/workoutVideoReader';
import { createWorkoutVideoExpiry } from '../services/workoutVideoExpiry';
import { createWorkoutVideoService } from '../services/workoutVideoService';
import type { VideoStorage } from '../integrations/videoStorage/videoStoragePort';
import { createWorkoutSessionLookup } from '../services/workoutSessionLookup';
import { createPortalAccessClosure } from '../services/portalAccessClosure';
import type { PortalAccessClosure } from '../services/portalAccessClosure';
import { createPortalAccessRules } from '../services/portalAccessRules';
import { createPortalAuthService } from '../services/portalAuthService';
import { createPortalInvitationService } from '../services/portalInvitationService';
import { createPortalPlanService } from '../services/portalPlanService';
import { createPortalRoutineService } from '../services/portalRoutineService';
import { createPortalSessionService } from '../services/portalSessionService';
import { createPrivacyNoticeService } from '../services/privacyNoticeService';
import { createDailyDigest } from '../services/dailyDigest';
import { createReminderJob } from '../services/reminderJob';
import { createSessionService } from '../services/sessionService';
import { createTelegramLinkService } from '../services/telegramLinkService';
import { createTelegramWebhookService } from '../services/telegramWebhookService';
import { createWhatsappLinkService } from '../services/whatsappLinkService';
import { createSettingsLogoService } from '../services/settingsLogoService';
import { createSettingsService } from '../services/settingsService';
import { SINGLETON } from '../services/settingsStore';
import { createTagService } from '../services/tagService';
import { createDietTemplateService, createRoutineTemplateService } from '../services/templateService';
import { createTotpService } from '../services/totpService';
import { createTrackingReportService } from '../services/trackingReportService';
import { createOverviewService } from '../services/overviewService';
import { createPatientRecordPdfService } from '../services/patientRecordPdfService';
import { createPdfRenderer } from '../services/pdfRenderer';
import { createPlanPdfService } from '../services/planPdfService';
import { createTrackingPdfService } from '../services/trackingPdfService';
import { createLogoFetcher } from '../integrations/logo/fetchLogo';
import { createNotifier } from '../integrations/notifier/createNotifier';
import type { StoragePort } from '../integrations/storage/storagePort';
import { Settings } from '../models/Settings';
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

type TrackingServicesDeps = {
  env: Pick<Env, 'encryptionKey'>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
};

// Tracking has its own cipher instance over the same 'clinical' HKDF key as the patients' clinical fields.
const createTrackingServices = ({ env, logger, audit }: TrackingServicesDeps) => {
  const codec = createMeasurementCodec({ cipher: createFieldCipher(env.encryptionKey, 'clinical'), logger });
  const metricDefinitionService = createMetricDefinitionService({ audit });
  const measurementService = createMeasurementService({ codec, audit, metrics: metricDefinitionService });
  const trackingReportService = createTrackingReportService({
    measurements: measurementService,
    metrics: metricDefinitionService,
    audit,
  });
  return { metricDefinitionService, measurementService, trackingReportService };
};

type PatientServicesDeps = {
  env: Pick<Env, 'encryptionKey' | 'clientUrl'> & Partial<Pick<Env, 'nodeEnv'>>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
  // Cleanup steps owned by other modules (measurements, ...), run after a patient is deleted.
  cascades?: ReadonlyArray<PatientCascade>;
  // Deactivating a patient or publishing a notice closes patient access. Scripts that do neither can omit it.
  portalAccess?: PortalAccessClosure;
};

// Clinical data gets its own HKDF key ('clinical'): the TOTP key can never decrypt it, nor the other way round.
const createPatientServices = ({ env, logger, audit, cascades = [], portalAccess }: PatientServicesDeps) => {
  const settingsService = createSettingsService({ audit });
  const tagService = createTagService({ audit });
  const privacyNoticeService = createPrivacyNoticeService({ audit, portalAccess });
  // consentService goes first: it does not depend on patientService, and patientService calls its purgeLink on delete.
  const consentService = createConsentService({
    audit,
    notices: privacyNoticeService,
    getClinicName: async () => (await settingsService.getPublicBranding()).clinicName,
    clientUrl: env.clientUrl,
    provisionalNotice: env.nodeEnv === 'development' ? PROVISIONAL_NOTICE : undefined,
  });
  const currentNoticeVersion = privacyNoticeService.currentVersion;
  const patientService = createPatientService({
    cipher: createFieldCipher(env.encryptionKey, 'clinical'),
    audit,
    logger,
    currentNoticeVersion,
    portalAccess,
    cascades: [{ name: 'consentLink', run: consentService.purgeLink }, ...cascades],
  });
  const patientExportService = createPatientExportService({ audit, currentNoticeVersion });
  return { settingsService, tagService, privacyNoticeService, patientService, consentService, patientExportService };
};

type LibraryServicesDeps = {
  storage: StoragePort;
  logger: Pick<Logger, 'warn'>;
  audit: AuditService;
};

// The library holds no patient data, so nothing here joins the patient delete cascades.
// Exercises need the two term services (category and equipment) to validate and name what they point to.
const createLibraryServices = ({ storage, logger, audit }: LibraryServicesDeps) => {
  const categoryService = createCategoryService({ audit });
  const equipmentService = createEquipmentService({ audit });
  const exerciseService = createExerciseService({ audit, categories: categoryService, equipment: equipmentService });
  const exerciseImageService = createExerciseImageService({ storage, exercises: exerciseService, audit, logger });
  const foodService = createFoodService({ audit });
  const settingsLogoService = createSettingsLogoService({ storage, audit, logger });
  const libraryDefaultsService = createLibraryDefaultsService({ audit });
  return {
    categoryService,
    equipmentService,
    exerciseService,
    exerciseImageService,
    foodService,
    settingsLogoService,
    libraryDefaultsService,
  };
};

type PlanServicesDeps = {
  env: Pick<Env, 'encryptionKey'>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
  exercises: Pick<ExerciseService, 'snapshotsByIds'>;
  foods: Pick<FoodService, 'saveIfMissing'>;
};

// Plans have their own cipher instance over the same 'clinical' HKDF key (like tracking). The templates hold no
// patient data, but they share the content builder with the plans. Plans join the patient delete cascades.
const createPlanServices = ({ env, logger, audit, exercises, foods }: PlanServicesDeps) => {
  const codec = createPlanCodec({ cipher: createFieldCipher(env.encryptionKey, 'clinical'), logger });
  const content = createPlanContent({ exercises, foods, logger });
  const routineTemplateService = createRoutineTemplateService({ audit, content });
  const dietTemplateService = createDietTemplateService({ audit, content });
  const planService = createPlanService({
    codec,
    audit,
    content,
    routineTemplates: routineTemplateService,
    dietTemplates: dietTemplateService,
  });
  const planLifecycle = createPlanLifecycle({
    plans: planService,
    codec,
    routineTemplates: routineTemplateService,
    dietTemplates: dietTemplateService,
  });
  // The builder is also what the owner's own routines use to copy the library names into their exercises.
  return { routineTemplateService, dietTemplateService, planService, planLifecycle, planContent: content };
};

type CalendarServicesDeps = {
  env: Pick<Env, 'encryptionKey'>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
  portalAccess?: PortalAccessClosure;
};

// Calendar events have their own cipher instance over the same 'clinical' HKDF key (like tracking and plans).
// The default fee of a new appointment is read from Settings (0 while there are no settings yet).
// Events join the patient delete cascades.
const createCalendarServices = ({ env, logger, audit, portalAccess }: CalendarServicesDeps) => {
  const codec = createCalendarEventCodec({ cipher: createFieldCipher(env.encryptionKey, 'clinical'), logger });
  const getDefaultFeeCents = async (): Promise<number> =>
    (await Settings.findOne(SINGLETON).select('defaultFeeCents').lean())?.defaultFeeCents ?? 0;
  const calendarLabelService = createCalendarLabelService({ audit });
  const calendarDefaultsService = createCalendarDefaultsService({ audit });
  const calendarEventService = createCalendarEventService({ codec, audit, labels: calendarLabelService, getDefaultFeeCents, portalAccess });
  const appointmentLifecycle = createAppointmentLifecycle({ events: calendarEventService });
  const chargeService = createChargeService();
  return { calendarLabelService, calendarDefaultsService, calendarEventService, appointmentLifecycle, chargeService };
};

type ReminderServicesDeps = {
  env: Pick<Env, 'telegram'>;
  logger: Pick<Logger, 'error' | 'info'>;
  audit: AuditService;
};

// Telegram notices to the practitioner and WhatsApp links for her patients. Nothing here decrypts event content.
// The single Telegram chat is not patient data, so none of this joins the patient delete cascades.
const createReminderServices = ({ env, logger, audit }: ReminderServicesDeps) => {
  const notifier = createNotifier({ env, logger });
  const telegramLinkService = createTelegramLinkService({ audit, telegram: env.telegram });
  const telegramWebhookService = createTelegramWebhookService({ links: telegramLinkService, notifier, logger });
  const reminderJob = createReminderJob({ links: telegramLinkService, notifier, logger });
  const dailyDigest = createDailyDigest({ links: telegramLinkService, notifier });
  const whatsappLinkService = createWhatsappLinkService({ audit });
  return { notifier, telegramLinkService, telegramWebhookService, reminderJob, dailyDigest, whatsappLinkService };
};

type ReportServicesDeps = {
  logger: Pick<Logger, 'warn'>;
  audit: AuditService;
  patients: Pick<PatientService, 'get'>;
  plans: Pick<PlanService, 'findOwned' | 'toDetail' | 'listForPatient'>;
  measurements: Pick<MeasurementService, 'history'>;
  metrics: Pick<MetricDefinitionService, 'catalog'>;
  events: Pick<CalendarEventService, 'listRange'>;
  charges: Pick<ChargeService, 'list' | 'balanceForPatient'>;
};

// The PDF files and Home only read what other modules own.
const createReportServices = ({ logger, audit, patients, plans, measurements, metrics, events, charges }: ReportServicesDeps) => {
  const renderer = createPdfRenderer({ fetchLogo: createLogoFetcher({ logger }), logger });
  const shared = { renderer, measurements, metrics, audit };
  const planPdfService = createPlanPdfService({ ...shared, plans });
  const patientRecordPdfService = createPatientRecordPdfService({ ...shared, patients, plans, charges });
  const trackingPdfService = createTrackingPdfService(shared);
  const overviewService = createOverviewService({ events, charges });
  return { planPdfService, patientRecordPdfService, trackingPdfService, overviewService };
};

type NotebookServicesDeps = {
  env: Pick<Env, 'encryptionKey'>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
  content: Pick<PlanContentBuilder, 'buildExercises'>;
  exercises: Pick<ExerciseService, 'snapshotsByIds'>;
};

// The owner's private notebook: her routines and her sessions. Her sessions have their own cipher instance over the
// 'clinical' key. Nothing here joins the patient delete cascades, and nothing reads a patient's data.
const createNotebookServices = ({ env, logger, audit, content, exercises }: NotebookServicesDeps) => {
  const ownerRoutineService = createOwnerRoutineService({ audit, content });
  const codec = createOwnerWorkoutLogCodec({ cipher: createFieldCipher(env.encryptionKey, 'clinical'), logger });
  const ownerWorkoutLogService = createOwnerWorkoutLogService({ codec, exercises, routines: ownerRoutineService });
  return { ownerRoutineService, ownerWorkoutLogService };
};

type VideoExpiryServicesDeps = {
  logger: Pick<Logger, 'warn'>;
  audit: AuditService;
  videoStorage: VideoStorage;
};

// The hourly clean-up and the patient delete step. Apart from the workout services so the job can start without the plans.
const createVideoExpiryServices = ({ logger, audit, videoStorage }: VideoExpiryServicesDeps) => ({
  workoutVideoExpiry: createWorkoutVideoExpiry({ storage: videoStorage, audit, logger }),
});

type WorkoutServicesDeps = {
  env: Pick<Env, 'encryptionKey'>;
  logger: Pick<Logger, 'error' | 'warn'>;
  videoStorage: VideoStorage;
  audit: AuditService;
  plans: Pick<PlanService, 'resolveWeek'>;
};

// The workout log has its own cipher instance over the 'clinical' key. It joins the patient delete cascades.
const createWorkoutServices = ({ env, logger, audit, plans, videoStorage }: WorkoutServicesDeps) => {
  const codec = createWorkoutLogCodec({ cipher: createFieldCipher(env.encryptionKey, 'clinical'), logger });
  const workoutLogService = createWorkoutLogService({
    codec,
    audit,
    sessions: createWorkoutSessionLookup({ plans }),
    videos: createWorkoutVideoReader(),
  });
  const workoutVideoService = createWorkoutVideoService({ storage: videoStorage, codec, audit, logger });
  const { workoutVideoExpiry } = createVideoExpiryServices({ logger, audit, videoStorage });
  return { workoutLogService, workoutVideoService, workoutVideoExpiry };
};

type PortalServicesDeps = {
  env: Pick<Env, 'jwtSecret' | 'clientUrl'>;
  audit: AuditService;
  plans: Pick<PlanService, 'resolveWeek' | 'readContent'>;
};

// Patient side. Its sessions and rules are its own: nothing here reads or writes the owner's.
// The patient access joins the patient delete cascades.
const createPortalServices = ({ env, audit, plans }: PortalServicesDeps) => {
  const { currentVersion } = createPrivacyNoticeService({ audit });
  const rules = createPortalAccessRules({ currentNoticeVersion: currentVersion });
  const sessions = createPortalSessionService();
  const portalAccessClosure = createPortalAccessClosure({ rules, sessions, audit });
  const portalInvitationService = createPortalInvitationService({ rules, sessions, audit, clientUrl: env.clientUrl });
  const portalAuthService = createPortalAuthService({ jwt: createJwtService({ env }), sessions, rules, closure: portalAccessClosure, audit });
  const portalRoutineService = createPortalRoutineService({ plans });
  const portalPlanService = createPortalPlanService({ plans });
  return { portalInvitationService, portalAuthService, portalRoutineService, portalPlanService, portalAccessClosure };
};

export {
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
  createVideoExpiryServices,
  createWorkoutServices,
};
