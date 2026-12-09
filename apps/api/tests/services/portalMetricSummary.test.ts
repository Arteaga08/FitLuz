import type { MeasurementValues } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { PORTAL_SUMMARY_METRICS } from '../../src/config/portal';
import { buildMetricSummary } from '../../src/services/portalMetricSummary';

const record = (date: string, values: Partial<MeasurementValues>) => ({
  date,
  values: { weightKg: 70, bmi: 24, heightCmSnapshot: 170, custom: [], notes: 'Nota clínica', ...values } as MeasurementValues,
});

describe('buildMetricSummary', () => {
  it('gives the latest value and the change since the first one, rounded to 2 decimals', () => {
    const summary = buildMetricSummary([
      record('2026-09-07', { weightKg: 74.2, waistCm: 83 }),
      record('2026-10-07', { weightKg: 72, waistCm: 80 }),
      record('2026-12-01', { weightKg: 68.4, waistCm: 76 }),
    ]);
    expect(summary.firstDate).toBe('2026-09-07');
    expect(summary.latestDate).toBe('2026-12-01');
    expect(summary.metrics.weightKg).toEqual({ value: 68.4, change: -5.8 });
    expect(summary.metrics.waistCm).toEqual({ value: 76, change: -7 });
    expect(summary.metrics.bmi).toEqual({ value: 24, change: 0 });
  });

  it('takes the newest and oldest record that have each measure', () => {
    const summary = buildMetricSummary([
      record('2026-09-07', {}),
      record('2026-10-07', { hipCm: 103 }),
      record('2026-11-07', { hipCm: 98 }),
      record('2026-12-01', {}),
    ]);
    expect(summary.metrics.hipCm).toEqual({ value: 98, change: -5 });
  });

  it('has no change with a single record of a measure, and null for one never taken', () => {
    const summary = buildMetricSummary([record('2026-12-01', { abdomenCm: 84 })]);
    expect(summary.metrics.abdomenCm).toEqual({ value: 84, change: null });
    expect(summary.metrics.visceralFat).toBeNull();
  });

  it('is all null without records', () => {
    const summary = buildMetricSummary([]);
    expect(summary).toMatchObject({ firstDate: null, latestDate: null });
    expect(Object.values(summary.metrics)).toEqual(PORTAL_SUMMARY_METRICS.map(() => null));
  });

  it('carries only the nine measures: no notes, no custom and none of the other metrics', () => {
    const summary = buildMetricSummary([record('2026-12-01', { chestCm: 90, muscleMassKg: 30, dailyCaloriesKcal: 1800 })]);
    expect(Object.keys(summary).sort()).toEqual(['firstDate', 'latestDate', 'metrics']);
    expect(Object.keys(summary.metrics)).toEqual([...PORTAL_SUMMARY_METRICS]);
    expect(JSON.stringify(summary)).not.toContain('Nota');
  });
});
