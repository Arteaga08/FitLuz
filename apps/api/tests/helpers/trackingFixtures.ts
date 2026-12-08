import { Patient } from '../../src/models/Patient';
import { createMeasurementCodec } from '../../src/services/measurementCodec';
import { createMeasurementService } from '../../src/services/measurementService';
import { createMetricDefinitionService } from '../../src/services/metricDefinitionService';
import { createTrackingReportService } from '../../src/services/trackingReportService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { buildPatientInput, createSilentLogger, createTestAudit } from './patientFixtures';

const TRACKING_ENCRYPTION_KEY = 'fixture-key-0123456789-abcdefghij-0123456789-xyz';

// Valid input for creating a measurement (the server adds bmi and the height copy).
const buildMeasurementInput = (overrides: Record<string, unknown> = {}) => ({
  date: '2026-11-20',
  weightKg: 70,
  ...overrides,
});

// A patient straight from the model (no clinical fields), enough to own measurements.
const createTestPatient = (overrides: Record<string, unknown> = {}) => Patient.create(buildPatientInput(overrides));

// The tracking services wired like the container does it, with the test audit and a silent logger.
const createTrackingServicesForTest = () => {
  const audit = createTestAudit();
  const logger = createSilentLogger();
  const cipher = createFieldCipher(TRACKING_ENCRYPTION_KEY, 'clinical');
  const codec = createMeasurementCodec({ cipher, logger });
  const metricDefinitionService = createMetricDefinitionService({ audit });
  const measurementService = createMeasurementService({ codec, audit, metrics: metricDefinitionService });
  const trackingReportService = createTrackingReportService({
    measurements: measurementService,
    metrics: metricDefinitionService,
    audit,
  });
  return { audit, logger, cipher, codec, metricDefinitionService, measurementService, trackingReportService };
};

export { TRACKING_ENCRYPTION_KEY, buildMeasurementInput, createTestPatient, createTrackingServicesForTest };
