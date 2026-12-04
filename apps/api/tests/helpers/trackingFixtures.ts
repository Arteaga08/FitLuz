import { Patient } from '../../src/models/Patient';
import { buildPatientInput } from './patientFixtures';

// Valid input for creating a measurement (the server adds bmi and the height copy).
const buildMeasurementInput = (overrides: Record<string, unknown> = {}) => ({
  date: '2026-11-20',
  weightKg: 70,
  ...overrides,
});

// A patient straight from the model (no clinical fields), enough to own measurements.
const createTestPatient = (overrides: Record<string, unknown> = {}) => Patient.create(buildPatientInput(overrides));

export { buildMeasurementInput, createTestPatient };
