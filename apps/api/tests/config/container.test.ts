import { describe, expect, it } from 'vitest';
import { createAuthServices, createLibraryServices, createPatientServices, createTrackingServices } from '../../src/config/container';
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
});
