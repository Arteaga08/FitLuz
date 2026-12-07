import { describe, expect, it } from 'vitest';
import { buildProgress } from '../../../src/services/pdfViewModels/progressSummary';
import { catalog, entry } from './fixtures';

describe('buildProgress', () => {
  it('is null without measurements', () => {
    expect(buildProgress([], catalog)).toBeNull();
  });

  it('shows only values on the first measurement, with no change and no table', () => {
    const progress = buildProgress([entry('2026-12-07', { dailyCaloriesKcal: 1800, waistCm: 80 })], catalog);
    expect(progress?.date).toBe('7 dic 2026');
    expect(progress?.previousDate).toBeNull();
    expect(progress?.items).toEqual([
      { label: 'Peso', value: '70 kg', change: null },
      { label: 'IMC', value: '24 kg/m²', change: null },
      { label: 'Calorías diarias', value: '1,800 kcal', change: null },
    ]);
    expect(progress?.evolution).toBeNull();
  });

  it('compares the last measurement against the one before it', () => {
    const progress = buildProgress(
      [entry('2026-11-01', { weightKg: 90 }), entry('2026-11-20', { weightKg: 75 }), entry('2026-12-07', { weightKg: 72.5, muscleMassKg: 30 })],
      catalog,
    );
    expect(progress?.previousDate).toBe('20 nov 2026');
    expect(progress?.items[0]).toEqual({ label: 'Peso', value: '72.5 kg', change: '-2.5' });
    // Not recorded last time: there is nothing to compare against.
    expect(progress?.items.find((item) => item.label === 'Masa muscular')?.change).toBeNull();
    expect(progress?.evolution?.columns).toEqual(['Fecha', 'Peso (kg)', 'IMC (kg/m²)', 'Masa muscular (kg)']);
    expect(progress?.evolution?.rows[0]).toEqual(['1 nov 2026', '90', '24', '—']);
  });

  it('keeps only the last 12 dates in the table', () => {
    const history = Array.from({ length: 15 }, (_, index) => entry(`2026-01-${String(index + 1).padStart(2, '0')}`, {}));
    const progress = buildProgress(history, catalog);
    expect(progress?.evolution?.rows).toHaveLength(12);
    expect(progress?.evolution?.rows[0]?.[0]).toBe('4 ene 2026');
  });
});
