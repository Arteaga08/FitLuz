import type { MeasurementValues, MetricCatalogDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { BUILTIN_METRICS } from '../../src/config/tracking';
import { buildComparison, buildSeries } from '../../src/services/trackingAnalytics';

const values = (overrides: Partial<MeasurementValues> = {}): MeasurementValues => ({
  weightKg: 70,
  bmi: 24.2,
  heightCmSnapshot: 170,
  custom: [],
  notes: '',
  ...overrides,
});

const entry = (date: string, overrides: Partial<MeasurementValues> = {}) => ({ date, values: values(overrides) });

const catalog: MetricCatalogDto = {
  builtin: BUILTIN_METRICS.map(({ key, label, unit, computed }) => ({ key, label, unit, computed: computed === true })),
  custom: [
    { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', label: 'Pliegue', unit: 'mm', active: true },
    { id: 'bbbbbbbbbbbbbbbbbbbbbbbb', label: 'Archivada', unit: 'u', active: false },
  ],
};

describe('buildSeries', () => {
  it('orders ascending and omits dates without a value', () => {
    const points = buildSeries(
      [entry('2026-11-20', { waistCm: 82 }), entry('2026-11-10'), entry('2026-11-01', { waistCm: 85 })],
      'waistCm',
    );
    expect(points).toEqual([
      { date: '2026-11-01', value: 85 },
      { date: '2026-11-20', value: 82 },
    ]);
  });

  it('reads the computed bmi and custom metrics', () => {
    const list = [entry('2026-11-01', { custom: [{ definitionId: 'aaaaaaaaaaaaaaaaaaaaaaaa', value: 12.5 }] }), entry('2026-11-02')];
    expect(buildSeries(list, 'bmi').map((point) => point.value)).toEqual([24.2, 24.2]);
    expect(buildSeries(list, 'custom:aaaaaaaaaaaaaaaaaaaaaaaa')).toEqual([{ date: '2026-11-01', value: 12.5 }]);
  });

  it('returns an empty list when nothing has the metric', () => {
    expect(buildSeries([entry('2026-11-01')], 'hipCm')).toEqual([]);
  });
});

describe('buildComparison', () => {
  it('computes to - from rounded to 2 decimals, in catalog order', () => {
    const result = buildComparison(entry('2026-10-01', { weightKg: 72.1, bmi: 24.9 }), entry('2026-11-01', { weightKg: 70.55, bmi: 24.4 }), catalog);
    expect(result.from).toBe('2026-10-01');
    expect(result.to).toBe('2026-11-01');
    expect(result.rows[0]).toEqual({ key: 'weightKg', label: 'Peso', unit: 'kg', fromValue: 72.1, toValue: 70.55, diff: -1.55 });
    expect(result.rows[1]).toMatchObject({ key: 'bmi', diff: -0.5 });
  });

  it('gives null when one side lacks the metric and skips metrics absent from both', () => {
    const result = buildComparison(entry('2026-10-01'), entry('2026-11-01', { waistCm: 80 }), catalog);
    expect(result.rows.find((row) => row.key === 'waistCm')).toEqual({
      key: 'waistCm',
      label: 'Cintura',
      unit: 'cm',
      fromValue: null,
      toValue: 80,
      diff: null,
    });
    expect(result.rows.find((row) => row.key === 'hipCm')).toBeUndefined();
  });

  it('includes custom metrics, archived ones with their label, and skips unknown ids', () => {
    const from = entry('2026-10-01', {
      custom: [
        { definitionId: 'bbbbbbbbbbbbbbbbbbbbbbbb', value: 3 },
        { definitionId: 'cccccccccccccccccccccccc', value: 9 },
      ],
    });
    const to = entry('2026-11-01', { custom: [{ definitionId: 'bbbbbbbbbbbbbbbbbbbbbbbb', value: 5 }] });
    const rows = buildComparison(from, to, catalog).rows.filter((row) => row.key.startsWith('custom:'));
    expect(rows).toEqual([
      { key: 'custom:bbbbbbbbbbbbbbbbbbbbbbbb', label: 'Archivada', unit: 'u', fromValue: 3, toValue: 5, diff: 2 },
    ]);
  });
});
