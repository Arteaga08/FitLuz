import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { createPatientService } from '../../src/services/patientService';
import { createFieldCipher } from '../../src/utils/fieldCipher';
import { buildTaskInput, createCalendarServicesForTest, createTestAppointment, createTestLabel } from '../helpers/calendarFixtures';
import { TEST_ACTOR, buildPatientInput, createSilentLogger, createTestAudit } from '../helpers/patientFixtures';
import { createPlanServicesForTest, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('calendar_cascade_test');

// The patient service with the same cascade steps routes/index.ts wires: plans and calendar events.
const setup = (eventsStep?: (patientId: string) => Promise<void>) => {
  const { calendarEventService } = createCalendarServicesForTest();
  const { planService } = createPlanServicesForTest();
  const logger = createSilentLogger();
  const patients = createPatientService({
    cipher: createFieldCipher('e'.repeat(48), 'clinical'),
    audit: createTestAudit(),
    logger,
    currentNoticeVersion: async () => null,
    cascades: [
      { name: 'plans', run: planService.purgeForPatient },
      { name: 'calendarEvents', run: eventsStep ?? calendarEventService.purgeForPatient },
    ],
  });
  return { patients, calendarEventService, logger };
};

const createInactivePatient = async (patients: ReturnType<typeof setup>['patients'], email: string) => {
  const created = await patients.create(buildPatientInput({ email }), TEST_ACTOR);
  await patients.setStatus(created.id, 'inactive', TEST_ACTOR);
  return created;
};

describe('deleting a patient purges their calendar events', () => {
  it('removes their appointments and tasks, and leaves other patients’ events and tasks without a patient', async () => {
    const { patients, calendarEventService } = setup();
    const label = await createTestLabel();
    const gone = await createInactivePatient(patients, 'a@example.com');
    const kept = await createInactivePatient(patients, 'b@example.com');
    await createTestAppointment(gone.id, { status: 'attended' });
    await createTestAppointment(gone.id, { status: 'cancelled' });
    await calendarEventService.create(buildTaskInput({ labelId: label.id, patientId: gone.id }) as never, TEST_ACTOR);
    const othersAppointment = await createTestAppointment(kept.id);
    const freeTask = await calendarEventService.create(buildTaskInput({ labelId: label.id }) as never, TEST_ACTOR);
    await patients.remove(gone.id, TEST_ACTOR);
    expect(await CalendarEvent.countDocuments({ patientId: gone.id })).toBe(0);
    expect((await CalendarEvent.find()).map((event) => event.id).sort()).toEqual([othersAppointment.id, freeTask.id].sort());
  });

  it('audits patient.deleted before purging, with no failed step', async () => {
    const { patients } = setup();
    const created = await createInactivePatient(patients, 'a@example.com');
    await createTestAppointment(created.id);
    await patients.remove(created.id, TEST_ACTOR);
    expect(await AuditLog.findOne({ action: 'patient.deleted' })).toMatchObject({ targetId: created.id });
    expect(await AuditLog.countDocuments({ action: 'patient.cascade_failed' })).toBe(0);
  });

  it('keeps purging the other steps when the events step fails, and records the failed step', async () => {
    const { patients, logger } = setup(async () => {
      throw new Error('detalle clínico que no debe loguearse');
    });
    const created = await createInactivePatient(patients, 'a@example.com');
    await createTestPlan(created.id);
    await createTestAppointment(created.id);
    await expect(patients.remove(created.id, TEST_ACTOR)).resolves.toBeUndefined();
    expect(await Patient.countDocuments({ _id: created.id })).toBe(0);
    expect(await Plan.countDocuments({ patientId: created.id })).toBe(0);
    expect(await Measurement.countDocuments({ patientId: created.id })).toBe(0);
    expect(await AuditLog.findOne({ action: 'patient.cascade_failed' })).toMatchObject({
      targetId: created.id,
      after: { steps: ['calendarEvents'] },
    });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('clínico');
  });
});
