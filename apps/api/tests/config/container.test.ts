import { describe, expect, it } from 'vitest';
import {
  createAuthServices,
  createCalendarServices,
  createLibraryServices,
  createPatientServices,
  createNotebookServices,
  createPlanServices,
  createReminderServices,
  createTrackingServices,
} from '../../src/config/container';
import { createLogger } from '../../src/config/logger';
import { createStubStorage } from '../../src/integrations/storage/stubStorage';
import { createTestEnv } from '../helpers/testEnv';

const setup = () => {
  const env = createTestEnv();
  const logger = createLogger(env);
  const { audit } = createAuthServices({ env, logger });
  return { env, logger, audit };
};

describe('container', () => {
  it('wires the patient services with the clinical cipher and the shared audit service', () => {
    const services = createPatientServices(setup());
    expect(Object.keys(services).sort()).toEqual([
      'consentService',
      'patientExportService',
      'patientService',
      'privacyNoticeService',
      'settingsService',
      'tagService',
    ]);
  });

  it('wires the tracking services', () => {
    const services = createTrackingServices(setup());
    expect(Object.keys(services).sort()).toEqual(['measurementService', 'metricDefinitionService', 'trackingReportService']);
  });

  it('accepts extra cascade steps for the patient service', () => {
    const { measurementService } = createTrackingServices(setup());
    const services = createPatientServices({
      ...setup(),
      cascades: [{ name: 'measurements', run: measurementService.purgeForPatient }],
    });
    expect(services.patientService).toBeDefined();
  });

  it('wires the library services over the given storage, with the shared audit service', () => {
    const { audit, logger } = setup();
    const services = createLibraryServices({ storage: createStubStorage(), audit, logger });
    expect(Object.keys(services).sort()).toEqual([
      'categoryService',
      'equipmentService',
      'exerciseImageService',
      'exerciseService',
      'foodService',
      'libraryDefaultsService',
      'settingsLogoService',
    ]);
  });

  it('wires the plan services over the library exercises and foods, with the shared audit service', () => {
    const { audit, logger, env } = setup();
    const { exerciseService, foodService } = createLibraryServices({ storage: createStubStorage(), audit, logger });
    const services = createPlanServices({ env, logger, audit, exercises: exerciseService, foods: foodService });
    expect(Object.keys(services).sort()).toEqual(['dietTemplateService', 'planContent', 'planLifecycle', 'planService', 'routineTemplateService']);
  });

  it('wires the owner notebook over the plan content builder, with no patient cascade', () => {
    const { audit, logger, env } = setup();
    const { exerciseService, foodService } = createLibraryServices({ storage: createStubStorage(), audit, logger });
    const { planContent } = createPlanServices({ env, logger, audit, exercises: exerciseService, foods: foodService });
    const services = createNotebookServices({ env, logger, audit, content: planContent, exercises: exerciseService });
    expect(Object.keys(services)).toEqual(['ownerRoutineService', 'ownerWorkoutLogService']);
  });

  it('accepts the plans purge as a cascade step for the patient service', () => {
    const { audit, logger, env } = setup();
    const { exerciseService, foodService } = createLibraryServices({ storage: createStubStorage(), audit, logger });
    const { planService } = createPlanServices({ env, logger, audit, exercises: exerciseService, foods: foodService });
    const services = createPatientServices({ ...setup(), cascades: [{ name: 'plans', run: planService.purgeForPatient }] });
    expect(services.patientService).toBeDefined();
  });

  it('wires the calendar services with the shared audit service', () => {
    const services = createCalendarServices(setup());
    expect(Object.keys(services).sort()).toEqual([
      'appointmentLifecycle',
      'calendarDefaultsService',
      'calendarEventService',
      'calendarLabelService',
      'chargeService',
    ]);
  });

  it('accepts the calendar events purge as a cascade step for the patient service', () => {
    const { calendarEventService } = createCalendarServices(setup());
    const services = createPatientServices({
      ...setup(),
      cascades: [{ name: 'calendarEvents', run: calendarEventService.purgeForPatient }],
    });
    expect(services.patientService).toBeDefined();
  });

  it('wires the reminder services with the shared audit service', () => {
    const services = createReminderServices(setup());
    expect(Object.keys(services).sort()).toEqual([
      'dailyDigest',
      'notifier',
      'reminderJob',
      'telegramLinkService',
      'telegramWebhookService',
      'whatsappLinkService',
    ]);
  });
});
