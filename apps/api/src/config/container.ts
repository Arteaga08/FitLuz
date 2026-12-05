import { AuditLog } from '../models/AuditLog';
import { createAdminAccountService } from '../services/adminAccountService';
import { createAuditService } from '../services/auditService';
import type { AuditService } from '../services/auditService';
import { createAuthService } from '../services/authService';
import { createConsentService } from '../services/consentService';
import { createExerciseImageService } from '../services/exerciseImageService';
import { createExerciseService } from '../services/exerciseService';
import { createFoodService } from '../services/foodService';
import { createJwtService } from '../services/jwtService';
import { createLibraryDefaultsService } from '../services/libraryDefaultsService';
import { createCategoryService, createEquipmentService } from '../services/libraryTermService';
import { createMeasurementService } from '../services/measurementService';
import { createMeasurementCodec } from '../services/measurementCodec';
import { createMetricDefinitionService } from '../services/metricDefinitionService';
import { createPatientExportService } from '../services/patientExportService';
import { createPatientService } from '../services/patientService';
import type { PatientCascade } from '../services/patientService';
import { createPrivacyNoticeService } from '../services/privacyNoticeService';
import { createSessionService } from '../services/sessionService';
import { createSettingsLogoService } from '../services/settingsLogoService';
import { createSettingsService } from '../services/settingsService';
import { createTagService } from '../services/tagService';
import { createTotpService } from '../services/totpService';
import { createTrackingReportService } from '../services/trackingReportService';
import type { StoragePort } from '../integrations/storage/storagePort';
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
  env: Pick<Env, 'encryptionKey' | 'clientUrl'>;
  logger: Pick<Logger, 'error'>;
  audit: AuditService;
  // Cleanup steps owned by other modules (measurements, ...), run after a patient is deleted.
  cascades?: ReadonlyArray<PatientCascade>;
};

// Clinical data gets its own HKDF key ('clinical'): the TOTP key can never decrypt it, nor the other way round.
const createPatientServices = ({ env, logger, audit, cascades = [] }: PatientServicesDeps) => {
  const settingsService = createSettingsService({ audit });
  const tagService = createTagService({ audit });
  const privacyNoticeService = createPrivacyNoticeService({ audit });
  // consentService goes first: it does not depend on patientService, and patientService calls its purgeLink on delete.
  const consentService = createConsentService({
    audit,
    notices: privacyNoticeService,
    getClinicName: async () => (await settingsService.getPublicBranding()).clinicName,
    clientUrl: env.clientUrl,
  });
  const currentNoticeVersion = privacyNoticeService.currentVersion;
  const patientService = createPatientService({
    cipher: createFieldCipher(env.encryptionKey, 'clinical'),
    audit,
    logger,
    currentNoticeVersion,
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

export { createAuthServices, createLibraryServices, createPatientServices, createTrackingServices };
