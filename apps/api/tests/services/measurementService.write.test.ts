import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Measurement } from '../../src/models/Measurement';
import { Patient } from '../../src/models/Patient';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { buildMeasurementInput, createTestPatient, createTrackingServicesForTest } from '../helpers/trackingFixtures';

useTestDatabase('measurement_service_write_test');

const missingId = () => new Types.ObjectId().toString();

describe('measurementService.create', () => {
  it('computes the bmi on the server, ignores the client one and copies the patient height', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient({ heightCm: 170 });
    const created = await measurementService.create(
      patient.id,
      buildMeasurementInput({ bmi: 99, heightCmSnapshot: 1, waistCm: 80, notes: 'Buen día' }) as never,
      TEST_ACTOR,
    );
    expect(created).toMatchObject({
      patientId: patient.id,
      date: '2026-11-20',
      weightKg: 70,
      bmi: 24.2,
      heightCmSnapshot: 170,
      waistCm: 80,
      notes: 'Buen día',
      custom: [],
    });
  });

  it('stores the data encrypted and only patientId and date in the clear', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const created = await measurementService.create(patient.id, buildMeasurementInput({ notes: 'nota privada' }), TEST_ACTOR);
    const raw = await Measurement.collection.findOne({ _id: new Types.ObjectId(created.id) });
    expect(raw?.data).toMatch(/^v1:/);
    expect(raw?.data).not.toContain('nota privada');
    expect(raw?.date).toEqual(new Date('2026-11-20T00:00:00.000Z'));
    expect(Object.keys(raw ?? {}).sort()).toEqual(['__v', '_id', 'createdAt', 'data', 'date', 'patientId', 'updatedAt']);
  });

  it('answers 404 for a missing or malformed patient and stores nothing', async () => {
    const { measurementService } = createTrackingServicesForTest();
    await expect(measurementService.create(missingId(), buildMeasurementInput(), TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos a ese paciente.',
    });
    await expect(measurementService.create('nope', buildMeasurementInput(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    expect(await Measurement.countDocuments()).toBe(0);
  });

  it('accepts inactive patients', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient({ status: 'inactive' });
    await expect(measurementService.create(patient.id, buildMeasurementInput(), TEST_ACTOR)).resolves.toMatchObject({ weightKg: 70 });
  });

  it('rejects a second record on the same day with a friendly 409, but allows another patient', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const a = await createTestPatient();
    const b = await createTestPatient();
    await measurementService.create(a.id, buildMeasurementInput(), TEST_ACTOR);
    await expect(measurementService.create(a.id, buildMeasurementInput({ weightKg: 71 }), TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya hay un registro de ese día; edítalo.',
    });
    await expect(measurementService.create(b.id, buildMeasurementInput(), TEST_ACTOR)).resolves.toBeDefined();
  });

  it('validates custom metric ids: they must exist', async () => {
    const { measurementService, metricDefinitionService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const metric = await metricDefinitionService.create({ label: 'Pliegue', unit: 'mm' }, TEST_ACTOR);
    await expect(
      measurementService.create(patient.id, buildMeasurementInput({ custom: [{ definitionId: missingId(), value: 3 }] }), TEST_ACTOR),
    ).rejects.toMatchObject({ statusCode: 400, message: 'Alguna métrica ya no existe.' });
    const created = await measurementService.create(
      patient.id,
      buildMeasurementInput({ custom: [{ definitionId: metric.id, value: 12.5 }] }),
      TEST_ACTOR,
    );
    expect(created.custom).toEqual([{ definitionId: metric.id, value: 12.5 }]);
  });

  it('removes the measurement and answers 404 when the patient is deleted mid-request', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const realCreate = Measurement.create.bind(Measurement) as (...args: unknown[]) => Promise<unknown>;
    const spy = vi.spyOn(Measurement, 'create').mockImplementation((async (...args: unknown[]) => {
      const doc = await realCreate(...args);
      await Patient.deleteOne({ _id: patient._id });
      return doc;
    }) as never);
    await expect(measurementService.create(patient.id, buildMeasurementInput(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    spy.mockRestore();
    expect(await Measurement.countDocuments()).toBe(0);
  });
});

describe('measurementService.update', () => {
  it('keeps the height copy when the patient record changes and recomputes the bmi from it', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient({ heightCm: 170 });
    const created = await measurementService.create(patient.id, buildMeasurementInput(), TEST_ACTOR);
    await Patient.updateOne({ _id: patient._id }, { heightCm: 190 });
    const updated = await measurementService.update(patient.id, created.id, { weightKg: 80 }, TEST_ACTOR);
    expect(updated).toMatchObject({ weightKg: 80, heightCmSnapshot: 170, bmi: 27.7 });
  });

  it('merges partial input and clears optional fields with null', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const created = await measurementService.create(patient.id, buildMeasurementInput({ waistCm: 80, hipCm: 100, notes: 'a' }), TEST_ACTOR);
    const updated = await measurementService.update(patient.id, created.id, { waistCm: null, chestCm: 95, notes: null }, TEST_ACTOR);
    expect(updated.waistCm).toBeUndefined();
    expect(updated).toMatchObject({ hipCm: 100, chestCm: 95, notes: '', weightKg: 70 });
    expect(updated.updatedAt >= created.updatedAt).toBe(true);
  });

  it('saves, edits and clears abdomen like waist and hip', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const created = await measurementService.create(patient.id, buildMeasurementInput({ abdomenCm: 90 }), TEST_ACTOR);
    expect(created.abdomenCm).toBe(90);
    const edited = await measurementService.update(patient.id, created.id, { abdomenCm: 88.5 }, TEST_ACTOR);
    expect(edited.abdomenCm).toBe(88.5);
    const cleared = await measurementService.update(patient.id, created.id, { abdomenCm: null }, TEST_ACTOR);
    expect(cleared.abdomenCm).toBeUndefined();
  });

  it('can move the date, and rejects landing on a day that already has a record', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const first = await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-11-01' }), TEST_ACTOR);
    await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-11-10' }), TEST_ACTOR);
    await expect(measurementService.update(patient.id, first.id, { date: '2026-11-10' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
    expect(await measurementService.update(patient.id, first.id, { date: '2026-11-05' }, TEST_ACTOR)).toMatchObject({ date: '2026-11-05' });
  });

  it('answers 404 for another patient\'s measurement, a missing one and malformed ids', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const a = await createTestPatient();
    const b = await createTestPatient();
    const created = await measurementService.create(a.id, buildMeasurementInput(), TEST_ACTOR);
    const notFound = { statusCode: 404, message: 'No encontramos ese registro.' };
    await expect(measurementService.update(b.id, created.id, { weightKg: 60 }, TEST_ACTOR)).rejects.toMatchObject(notFound);
    await expect(measurementService.update(a.id, missingId(), { weightKg: 60 }, TEST_ACTOR)).rejects.toMatchObject(notFound);
    await expect(measurementService.update(a.id, 'nope', { weightKg: 60 }, TEST_ACTOR)).rejects.toMatchObject(notFound);
    await expect(measurementService.update('nope', created.id, { weightKg: 60 }, TEST_ACTOR)).rejects.toMatchObject(notFound);
  });
});

describe('measurementService.remove and purgeForPatient', () => {
  it('deletes one measurement, scoped to its patient', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const a = await createTestPatient();
    const b = await createTestPatient();
    const created = await measurementService.create(a.id, buildMeasurementInput(), TEST_ACTOR);
    await expect(measurementService.remove(b.id, created.id, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
    await measurementService.remove(a.id, created.id, TEST_ACTOR);
    expect(await Measurement.countDocuments()).toBe(0);
  });

  it('purges every measurement of one patient and leaves the others', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const a = await createTestPatient();
    const b = await createTestPatient();
    await measurementService.create(a.id, buildMeasurementInput({ date: '2026-11-01' }), TEST_ACTOR);
    await measurementService.create(a.id, buildMeasurementInput({ date: '2026-11-02' }), TEST_ACTOR);
    await measurementService.create(b.id, buildMeasurementInput(), TEST_ACTOR);
    await measurementService.purgeForPatient(a.id);
    expect(await Measurement.countDocuments({ patientId: a._id })).toBe(0);
    expect(await Measurement.countDocuments({ patientId: b._id })).toBe(1);
  });
});

describe('measurementService audit', () => {
  it('records ids and field names, never values or notes', async () => {
    const { measurementService } = createTrackingServicesForTest();
    const patient = await createTestPatient();
    const created = await measurementService.create(patient.id, buildMeasurementInput({ weightKg: 73.37, notes: 'confidencial' }), TEST_ACTOR);
    await measurementService.update(patient.id, created.id, { weightKg: 74.41, notes: 'otra nota' }, TEST_ACTOR);
    await measurementService.remove(patient.id, created.id, TEST_ACTOR);
    const entries = await AuditLog.find({ module: 'tracking' }).sort({ _id: 1 }).lean();
    expect(entries.map((entry) => entry.action)).toEqual(['measurement.created', 'measurement.updated', 'measurement.deleted']);
    expect(entries.every((entry) => entry.targetId === created.id)).toBe(true);
    expect(entries[0]?.after).toMatchObject({ patientId: patient.id, fields: expect.arrayContaining(['date', 'weightKg', 'notes']) });
    const dump = JSON.stringify(entries);
    for (const secret of ['73.37', '74.41', 'confidencial', 'otra nota']) expect(dump).not.toContain(secret);
  });
});
