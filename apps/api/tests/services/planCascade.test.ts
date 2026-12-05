import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { createPatientService } from '../../src/services/patientService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { TEST_ACTOR, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { createPlanServicesForTest, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { buildMeasurementInput, createTrackingServicesForTest } from '../helpers/trackingFixtures';

useTestDatabase('plan_cascade_test');

// The patient service with the same cascade steps routes/index.ts wires: measurements and plans.
const setup = (plansStep?: (patientId: string) => Promise<void>) => {
  const { planService } = createPlanServicesForTest();
  const { measurementService } = createTrackingServicesForTest();
  const logger = createSilentLogger();
  const patients = createPatientService({
    cipher: createFieldCipher('e'.repeat(48), 'clinical'),
    audit: createTestAudit(),
    logger,
    currentNoticeVersion: async () => null,
    cascades: [
      { name: 'measurements', run: measurementService.purgeForPatient },
      { name: 'plans', run: plansStep ?? planService.purgeForPatient },
    ],
  });
  return { patients, planService, measurementService, logger };
};

const createInactivePatient = async (patients: ReturnType<typeof setup>['patients'], email: string) => {
  const created = await patients.create(buildPatientInput({ email }), TEST_ACTOR);
  await patients.setStatus(created.id, 'inactive', TEST_ACTOR);
  return created;
};

describe('deleting a patient purges their plans', () => {
  it('removes every plan of the patient, whatever its status, and leaves the plans of others', async () => {
    const { patients } = setup();
    const gone = await createInactivePatient(patients, 'a@example.com');
    const kept = await createInactivePatient(patients, 'b@example.com');
    for (const status of ['draft', 'active', 'archived'] as const) await createTestPlan(gone.id, { status });
    const othersPlan = await createTestPlan(kept.id, { status: 'active' });
    await patients.remove(gone.id, TEST_ACTOR);
    expect(await Plan.countDocuments({ patientId: gone.id })).toBe(0);
    expect((await Plan.find()).map((plan) => plan.id)).toEqual([othersPlan.id]);
  });

  it('audits patient.deleted before purging', async () => {
    const { patients } = setup();
    const created = await createInactivePatient(patients, 'a@example.com');
    await createTestPlan(created.id);
    await patients.remove(created.id, TEST_ACTOR);
    expect(await AuditLog.findOne({ action: 'patient.deleted' })).toMatchObject({ targetId: created.id });
    expect(await AuditLog.countDocuments({ action: 'patient.cascade_failed' })).toBe(0);
  });

  it('keeps purging the measurements when the plans step fails, and records the failed step', async () => {
    const { patients, measurementService, logger } = setup(async () => {
      throw new Error('detalle clínico que no debe loguearse');
    });
    const created = await createInactivePatient(patients, 'a@example.com');
    await measurementService.create(created.id, buildMeasurementInput(), TEST_ACTOR);
    await createTestPlan(created.id);
    await expect(patients.remove(created.id, TEST_ACTOR)).resolves.toBeUndefined();
    expect(await Patient.countDocuments({ _id: created.id })).toBe(0);
    expect(await Measurement.countDocuments({ patientId: created.id })).toBe(0);
    expect(await AuditLog.findOne({ action: 'patient.cascade_failed' })).toMatchObject({ targetId: created.id, after: { steps: ['plans'] } });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('clínico');
  });
});
