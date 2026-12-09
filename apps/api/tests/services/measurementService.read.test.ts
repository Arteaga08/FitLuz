import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../../src/models/AuditLog';
import { Measurement } from '../../src/models/Measurement';
import { TEST_ACTOR } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';
import { buildMeasurementInput, createTestPatient, createTrackingServicesForTest } from '../helpers/trackingFixtures';

useTestDatabase('measurement_service_read_test');

const missingId = () => new Types.ObjectId().toString();

// Three records for one patient and a custom metric that gets archived afterwards.
const seed = async () => {
  const services = createTrackingServicesForTest();
  const { measurementService, metricDefinitionService } = services;
  const patient = await createTestPatient({ heightCm: 170 });
  const metric = await metricDefinitionService.create({ label: 'Pliegue', unit: 'mm' }, TEST_ACTOR);
  const input = (date: string, extra: Record<string, unknown>) => buildMeasurementInput({ date, ...extra });
  await measurementService.create(patient.id, input('2026-11-01', { weightKg: 72, waistCm: 85, custom: [{ definitionId: metric.id, value: 20 }] }), TEST_ACTOR);
  await measurementService.create(patient.id, input('2026-11-10', { weightKg: 71, notes: '=cmd' }), TEST_ACTOR);
  await measurementService.create(patient.id, input('2026-11-20', { weightKg: 70, waistCm: 82, custom: [{ definitionId: metric.id, value: 18 }] }), TEST_ACTOR);
  await metricDefinitionService.update(metric.id, { active: false }, TEST_ACTOR);
  return { ...services, patient, metric };
};

describe('measurementService.list and get', () => {
  it('lists newest first with pagination meta and full decrypted DTOs', async () => {
    const { measurementService, patient } = await seed();
    const page = await measurementService.list(patient.id, { limit: '2' });
    expect(page.items.map((item) => item.date)).toEqual(['2026-11-20', '2026-11-10']);
    expect(page.items[0]).toMatchObject({ weightKg: 70, bmi: 24.2, waistCm: 82 });
    expect(page.meta).toEqual({ total: 3, page: 1, limit: 2, pages: 2 });
    expect((await measurementService.list(patient.id, { limit: '2', page: '2' })).items.map((item) => item.date)).toEqual(['2026-11-01']);
  });

  it('filters by from and to (inclusive)', async () => {
    const { measurementService, patient } = await seed();
    const page = await measurementService.list(patient.id, { from: '2026-11-05', to: '2026-11-10' });
    expect(page.items.map((item) => item.date)).toEqual(['2026-11-10']);
  });

  it('answers 404 for a missing patient and never lists another patient\'s records', async () => {
    const { measurementService } = await seed();
    await expect(measurementService.list(missingId(), {})).rejects.toMatchObject({ statusCode: 404 });
    await expect(measurementService.list('nope', {})).rejects.toMatchObject({ statusCode: 404 });
    const other = await createTestPatient();
    expect((await measurementService.list(other.id, {})).items).toEqual([]);
  });

  it('gets one record scoped to its patient', async () => {
    const { measurementService, patient } = await seed();
    const [first] = (await measurementService.list(patient.id, {})).items;
    expect(await measurementService.get(patient.id, first!.id)).toEqual(first);
    const other = await createTestPatient();
    await expect(measurementService.get(other.id, first!.id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('answers a generic 500 when a stored record cannot be decrypted', async () => {
    const { measurementService, patient, logger } = await seed();
    const [first] = (await measurementService.list(patient.id, {})).items;
    await Measurement.updateOne({ _id: first!.id }, { data: 'v1:AAAA' });
    await expect(measurementService.get(patient.id, first!.id)).rejects.toMatchObject({ statusCode: 500, isOperational: false });
    expect(logger.error).toHaveBeenCalledWith({ measurementId: first!.id }, expect.any(String));
  });
});

describe('measurementService.series', () => {
  it('returns ascending points, skipping dates without a value', async () => {
    const { measurementService, patient } = await seed();
    const series = await measurementService.series(patient.id, 'waistCm', {});
    expect(series).toEqual({
      metric: { key: 'waistCm', label: 'Cintura', unit: 'cm' },
      points: [
        { date: '2026-11-01', value: 85 },
        { date: '2026-11-20', value: 82 },
      ],
    });
  });

  it('applies the range and keeps archived custom metrics readable', async () => {
    const { measurementService, patient, metric } = await seed();
    const series = await measurementService.series(patient.id, `custom:${metric.id}`, { from: '2026-11-05' });
    expect(series.metric).toEqual({ key: `custom:${metric.id}`, label: 'Pliegue', unit: 'mm' });
    expect(series.points).toEqual([{ date: '2026-11-20', value: 18 }]);
  });

  it('rejects an unknown metric with a friendly 400', async () => {
    const { measurementService, patient } = await seed();
    const expected = { statusCode: 400, message: 'Esa métrica no existe.' };
    await expect(measurementService.series(patient.id, 'shoeSize', {})).rejects.toMatchObject(expected);
    await expect(measurementService.series(patient.id, `custom:${missingId()}`, {})).rejects.toMatchObject(expected);
    await expect(measurementService.series(patient.id, 'custom:nope', {})).rejects.toMatchObject(expected);
  });
});

describe('measurementService.compare', () => {
  it('compares two recorded dates, including archived custom metrics', async () => {
    const { measurementService, patient, metric } = await seed();
    const result = await measurementService.compare(patient.id, '2026-11-01', '2026-11-20');
    expect(result).toMatchObject({ from: '2026-11-01', to: '2026-11-20' });
    expect(result.rows.find((row) => row.key === 'weightKg')).toMatchObject({ fromValue: 72, toValue: 70, diff: -2 });
    expect(result.rows.find((row) => row.key === `custom:${metric.id}`)).toMatchObject({ label: 'Pliegue', diff: -2 });
  });

  it('answers 404 when a date has no record', async () => {
    const { measurementService, patient } = await seed();
    await expect(measurementService.compare(patient.id, '2026-11-01', '2026-11-15')).rejects.toMatchObject({
      statusCode: 404,
      message: 'No hay registro en esa fecha.',
    });
  });
});

describe('trackingReportService.exportCsv', () => {
  it('builds one row per date, ascending, with custom columns, the height copy and notes', async () => {
    const { trackingReportService, patient } = await seed();
    const { csv, filename } = await trackingReportService.exportCsv(patient.id, TEST_ACTOR);
    expect(filename).toMatch(/^seguimiento-\d{4}-\d{2}-\d{2}\.csv$/);
    const lines = csv.slice(1).split('\r\n').filter(Boolean);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('"Fecha","Peso (kg)","IMC (kg/m²)"');
    expect(lines[0]).toContain('"Pliegue (mm)"');
    expect(lines[0]?.endsWith('"Notas"')).toBe(true);
    expect(lines[1]).toContain('"2026-11-01","72"');
    expect(lines[3]).toContain('"2026-11-20","70"');
    expect(lines[2]).toContain(`"'=cmd"`);
    expect(lines[1]).toContain('"170"');
  });

  it('puts abdomen between waist and hip and leaves it empty when a record has none', async () => {
    const { measurementService, trackingReportService } = createTrackingServicesForTest();
    const patient = await createTestPatient({ heightCm: 170 });
    await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-11-01', waistCm: 85, abdomenCm: 91, hipCm: 100 }), TEST_ACTOR);
    await measurementService.create(patient.id, buildMeasurementInput({ date: '2026-11-10', waistCm: 84 }), TEST_ACTOR);
    const { csv } = await trackingReportService.exportCsv(patient.id, TEST_ACTOR);
    const [header, first, second] = csv.slice(1).split('\r\n').filter(Boolean);
    expect(header).toContain('"Cintura (cm)","Abdomen (cm)","Cadera (cm)"');
    expect(first).toContain('"85","91","100"');
    expect(second).toContain('"84","",""');
  });

  it('audits the count but not the content, and 404s for a missing patient', async () => {
    const { trackingReportService, patient } = await seed();
    await trackingReportService.exportCsv(patient.id, TEST_ACTOR);
    expect(await AuditLog.findOne({ action: 'export.measurements_csv' })).toMatchObject({
      module: 'exports',
      targetId: patient.id,
      after: { count: 3 },
    });
    await expect(trackingReportService.exportCsv(missingId(), TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });
});
