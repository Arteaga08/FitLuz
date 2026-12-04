import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Measurement } from '../../src/models/Measurement';
import { MetricDefinition } from '../../src/models/MetricDefinition';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('tracking_models_test');

const buildMeasurement = (overrides: Record<string, unknown> = {}) => ({
  patientId: new Types.ObjectId(),
  date: new Date('2026-12-01T00:00:00Z'),
  data: 'v1:aa:bb:cc',
  ...overrides,
});

describe('MetricDefinition model', () => {
  it('derives a normalized key and defaults to active', async () => {
    const metric = await MetricDefinition.create({ label: '  Pliegue tricipital ', unit: 'mm' });
    expect(metric.label).toBe('Pliegue tricipital');
    expect(metric.labelKey).toBe('pliegue tricipital');
    expect(metric.active).toBe(true);
  });

  it('rejects labels that differ only by case or accents', async () => {
    await MetricDefinition.create({ label: 'Glucosa en ayunas', unit: 'mg/dL' });
    await expect(MetricDefinition.create({ label: 'GLUCOSA EN AYUNAS', unit: 'mg/dL' })).rejects.toMatchObject({ code: 11000 });
    await expect(MetricDefinition.create({ label: 'Glucosá en ayunas', unit: 'mg/dL' })).rejects.toMatchObject({ code: 11000 });
  });

  it('requires a unit', async () => {
    await expect(MetricDefinition.create({ label: 'x' })).rejects.toThrow();
  });
});

describe('Measurement model', () => {
  it('stores the patient, the day and the encrypted payload', async () => {
    const created = await Measurement.create(buildMeasurement());
    expect(created.data).toBe('v1:aa:bb:cc');
    expect(created.createdAt).toBeInstanceOf(Date);
  });

  it('rejects a second measurement for the same patient and day', async () => {
    const patientId = new Types.ObjectId();
    await Measurement.create(buildMeasurement({ patientId }));
    await expect(Measurement.create(buildMeasurement({ patientId }))).rejects.toMatchObject({ code: 11000 });
  });

  it('allows the same day for different patients and different days for one patient', async () => {
    const patientId = new Types.ObjectId();
    await Measurement.create(buildMeasurement({ patientId }));
    await Measurement.create(buildMeasurement());
    await Measurement.create(buildMeasurement({ patientId, date: new Date('2026-12-02T00:00:00Z') }));
    expect(await Measurement.countDocuments()).toBe(3);
  });

  it('rejects a payload that is not a v1 ciphertext', async () => {
    await expect(Measurement.create(buildMeasurement({ data: '{"weightKg":70}' }))).rejects.toThrow();
  });

  it('requires patientId, date and data', async () => {
    await expect(Measurement.create({})).rejects.toThrow();
  });
});
