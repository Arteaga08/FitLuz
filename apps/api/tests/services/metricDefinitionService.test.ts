import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { BUILTIN_METRICS } from '../../src/config/tracking';
import { AuditLog } from '../../src/models/AuditLog';
import { createMetricDefinitionService } from '../../src/services/metricDefinitionService';
import { TEST_ACTOR, createTestAudit } from '../helpers/patientFixtures';
import { useTestDatabase } from '../helpers/testDatabase';

useTestDatabase('metric_definition_service_test');

const service = () => createMetricDefinitionService({ audit: createTestAudit() });
const missingId = () => new Types.ObjectId().toString();

describe('metricDefinitionService.catalog', () => {
  it('returns the built-in metrics from code plus the active custom ones', async () => {
    const s = service();
    await s.create({ label: 'Pliegue tríceps', unit: 'mm' }, TEST_ACTOR);
    const catalog = await s.catalog({ includeArchived: false });
    expect(catalog.builtin).toHaveLength(BUILTIN_METRICS.length);
    expect(catalog.builtin[0]).toEqual({ key: 'weightKg', label: 'Peso', unit: 'kg', computed: false });
    expect(catalog.builtin.find((metric) => metric.key === 'bmi')?.computed).toBe(true);
    const keys = catalog.builtin.map((metric) => metric.key);
    expect(keys.indexOf('abdomenCm')).toBe(keys.indexOf('waistCm') + 1);
    expect(catalog.builtin.find((metric) => metric.key === 'abdomenCm')).toEqual({ key: 'abdomenCm', label: 'Abdomen', unit: 'cm', computed: false });
    expect(catalog.custom).toEqual([{ id: expect.any(String), label: 'Pliegue tríceps', unit: 'mm', active: true }]);
  });

  it('hides archived metrics unless asked, sorted by label', async () => {
    const s = service();
    const old = await s.create({ label: 'Zeta', unit: 'u' }, TEST_ACTOR);
    await s.create({ label: 'Alfa', unit: 'u' }, TEST_ACTOR);
    await s.update(old.id, { active: false }, TEST_ACTOR);
    expect((await s.catalog({ includeArchived: false })).custom.map((metric) => metric.label)).toEqual(['Alfa']);
    const all = (await s.catalog({ includeArchived: true })).custom;
    expect(all.map((metric) => [metric.label, metric.active])).toEqual([
      ['Alfa', true],
      ['Zeta', false],
    ]);
  });
});

describe('metricDefinitionService.create', () => {
  it('rejects a repeated label ignoring case and accents with a friendly 409', async () => {
    const s = service();
    await s.create({ label: 'Pliegue', unit: 'mm' }, TEST_ACTOR);
    await expect(s.create({ label: ' PLIÉGUE ', unit: 'cm' }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Ya tienes una métrica con ese nombre.',
    });
  });
});

describe('metricDefinitionService.update', () => {
  it('renames, archives and restores a metric', async () => {
    const s = service();
    const created = await s.create({ label: 'Pliegue', unit: 'mm' }, TEST_ACTOR);
    expect(await s.update(created.id, { label: 'Pliegue bicipital' }, TEST_ACTOR)).toMatchObject({ label: 'Pliegue bicipital' });
    expect(await s.update(created.id, { active: false }, TEST_ACTOR)).toMatchObject({ active: false });
    expect(await s.update(created.id, { active: true }, TEST_ACTOR)).toMatchObject({ active: true });
  });

  it('rejects renaming onto another label with 409', async () => {
    const s = service();
    const a = await s.create({ label: 'A', unit: 'u' }, TEST_ACTOR);
    await s.create({ label: 'B', unit: 'u' }, TEST_ACTOR);
    await expect(s.update(a.id, { label: 'b' }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('answers 404 for a malformed or missing id', async () => {
    const s = service();
    await expect(s.update('not-an-id', { active: false }, TEST_ACTOR)).rejects.toMatchObject({
      statusCode: 404,
      message: 'No encontramos esa métrica.',
    });
    await expect(s.update(missingId(), { active: false }, TEST_ACTOR)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('ignores a unit sent on update: it is immutable', async () => {
    const s = service();
    const created = await s.create({ label: 'Pliegue', unit: 'mm' }, TEST_ACTOR);
    const updated = await s.update(created.id, { label: 'Pliegue 2', unit: 'cm' } as never, TEST_ACTOR);
    expect(updated.unit).toBe('mm');
  });
});

describe('metricDefinitionService audit', () => {
  it('records ids and field names, never the label', async () => {
    const s = service();
    const created = await s.create({ label: 'Etiqueta secreta', unit: 'mm' }, TEST_ACTOR);
    await s.update(created.id, { label: 'Otra secreta', active: false }, TEST_ACTOR);
    const entries = await AuditLog.find({ module: 'tracking' }).sort({ _id: 1 }).lean();
    expect(entries.map((entry) => entry.action)).toEqual(['metric_definition.created', 'metric_definition.updated']);
    expect(entries[1]).toMatchObject({ targetId: created.id, after: { fields: ['label', 'active'] } });
    expect(JSON.stringify(entries)).not.toContain('secreta');
  });
});
