import { describe, expect, it } from 'vitest';
import { CalendarEvent } from '../../src/models/CalendarEvent';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { Plan } from '../../src/models/Plan';
import { createChargeService } from '../../src/services/chargeService';
import { createWhatsappLinkService } from '../../src/services/whatsappLinkService';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { createPlanServicesForTest, createTestPlan } from '../helpers/planFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { buildMeasurementInput, createTestPatient, createTrackingServicesForTest } from '../helpers/trackingFixtures';
import { createCalendarServicesForTest, createTestAppointment } from '../helpers/calendarFixtures';

useTestDatabase('deleted_patient_test');

// A cascade step can fail: whatever stays behind must not be readable.
describe('records left behind by a deleted patient', () => {
  it('can still be erased', async () => {
    const { planService } = createPlanServicesForTest();
    const { measurementService } = createTrackingServicesForTest();
    const { calendarEventService } = createCalendarServicesForTest();
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    const record = await measurementService.create(patient.id, buildMeasurementInput() as never, TEST_ACTOR);
    const { id } = await createTestAppointment(patient.id);
    await Patient.deleteOne({ _id: patient._id });
    await planService.remove(plan.id, TEST_ACTOR);
    await measurementService.remove(patient.id, record.id, TEST_ACTOR);
    await calendarEventService.remove(id, TEST_ACTOR);
    expect(await Promise.all([Plan.countDocuments(), Measurement.countDocuments(), CalendarEvent.countDocuments()])).toEqual([0, 0, 0]);
  });

  it('does not count her charges', async () => {
    const patient = await createTestPatient();
    await createTestAppointment(patient.id, { status: 'attended', feeCents: 50_000 });
    const charges = createChargeService();
    expect((await charges.list({})).pendingCents).toBe(50_000);
    await Patient.deleteOne({ _id: patient._id });
    expect(await charges.list({})).toMatchObject({ items: [], pendingCents: 0, meta: { total: 0 } });
    expect((await charges.list({ patientId: patient.id })).items).toEqual([]);
  });

  it('answers 404 for the WhatsApp link', async () => {
    const patient = await createTestPatient();
    const { id } = await createTestAppointment(patient.id);
    await Patient.deleteOne({ _id: patient._id });
    const whatsapp = createWhatsappLinkService({ audit: { record: async () => undefined } });
    await expect(whatsapp.forEvent(id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers 404 for her plan', async () => {
    const { planService } = createPlanServicesForTest();
    const patient = await createTestPatient();
    const plan = await createTestPlan(patient.id);
    await Patient.deleteOne({ _id: patient._id });
    await expect(planService.get(plan.id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers 404 for her measurement', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const record = await measurementService.create(patient.id, buildMeasurementInput() as never, TEST_ACTOR);
    await Patient.deleteOne({ _id: patient._id });
    await expect(measurementService.get(patient.id, record.id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('hides her appointment by id and in the agenda', async () => {
    const { calendarEventService } = createCalendarServicesForTest();
    const patient = await createTestPatient();
    const { id } = await createTestAppointment(patient.id);
    const event = await calendarEventService.get(id);
    const day = event.startAt.slice(0, 10);
    expect(await calendarEventService.listRange({ from: day, to: day })).toHaveLength(1);
    await Patient.deleteOne({ _id: patient._id });
    await expect(calendarEventService.get(event.id)).rejects.toMatchObject({ statusCode: 404 });
    expect(await calendarEventService.listRange({ from: day, to: day })).toEqual([]);
  });
});
