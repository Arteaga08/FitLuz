import { describe, expect, it } from 'vitest';
import { buildProgress } from '../../../src/services/pdfViewModels/progressSummary';
import { catalog, entry } from './fixtures';

describe('buildProgress', () => {
  it('is null without measurements', () => {
    expect(buildProgress([], catalog)).toBeNull();
  });

  it('shows only current values on the first measurement', () => {
    const progress = buildProgress([entry('2026-12-07', { dailyCaloriesKcal: 1800, waistCm: 80 })], catalog);
    expect(progress?.current).toEqual({ date: '7 dic 2026', shortDate: '7 dic' });
    expect(progress?.previous).toBeNull();
    expect(progress?.rows).toEqual([
      { label: 'Peso', unit: 'kg', before: null, now: '70', change: null },
      { label: 'IMC', unit: 'kg/m²', before: null, now: '24', change: null },
      { label: 'Calorías diarias', unit: 'kcal', before: null, now: '1,800', change: null },
    ]);
    expect(progress?.dailyCalories).toBe('1,800');
  });

  it('compares the last measurement against the one right before it', () => {
    const progress = buildProgress(
      [entry('2026-11-01', { weightKg: 90 }), entry('2026-11-20', { weightKg: 75 }), entry('2026-12-07', { weightKg: 72.5, muscleMassKg: 30 })],
      catalog,
    );
    expect(progress?.previous).toEqual({ date: '20 nov 2026', shortDate: '20 nov' });
    expect(progress?.rows[0]).toEqual({ label: 'Peso', unit: 'kg', before: '75', now: '72.5', change: '-2.5' });
    // Not recorded last time: there is nothing to compare against.
    expect(progress?.rows.find((row) => row.label === 'Masa muscular')).toMatchObject({ before: null, change: null });
    expect(progress?.dailyCalories).toBeNull();
  });
});
