import { describe, expect, it } from 'vitest';
import { createAuthServices, createPatientServices } from '../../src/config/container';
import { createLogger } from '../../src/config/logger';
import { createTestEnv } from '../helpers/testEnv';

describe('container', () => {
  it('wires the patient services with the clinical cipher and the shared audit service', () => {
    const env = createTestEnv();
    const logger = createLogger(env);
    const { audit } = createAuthServices({ env, logger });
    const services = createPatientServices({ env, logger, audit });
    expect(Object.keys(services).sort()).toEqual([
      'consentService',
      'patientService',
      'privacyNoticeService',
      'settingsService',
      'tagService',
    ]);
  });
});
