import { describe, expect, it } from 'vitest';
import { buildTrackingTables } from '../../../src/services/pdfViewModels/trackingTable';
import { catalog, entry } from './fixtures';

describe('buildTrackingTables', () => {
  it('is empty without measurements', () => {
    expect(buildTrackingTables([], catalog)).toEqual([]);
  });

  it('keeps only columns with data and adds the first to last change', () => {
    const [table, ...rest] = buildTrackingTables(
      [
        entry('2026-11-01', { weightKg: 80, waistCm: 90, custom: [{ definitionId: 'c1', value: 120 }] }),
        entry('2026-12-01', { weightKg: 76 }),
        entry('2026-12-07', { weightKg: 75, waistCm: 85 }),
      ],
      catalog,
    );
    expect(rest).toEqual([]);
    expect(table?.columns).toEqual(['Fecha', 'Peso (kg)', 'IMC (kg/m²)', 'Cintura (cm)', 'Estatura (cm)', 'Presión (mmHg)']);
    expect(table?.rows[1]).toEqual(['1 dic 2026', '76', '24', '—', '170', '—']);
    expect(table?.footer).toEqual(['Cambio', '-5', 'Sin cambio', '-5', 'Sin cambio', '—']);
    expect(JSON.stringify(table)).not.toContain('nota privada');
  });

  it('shows the abdomen column only when someone recorded it, between waist and hip', () => {
    const [withData] = buildTrackingTables(
      [entry('2026-12-01', { waistCm: 85, abdomenCm: 92, hipCm: 100 }), entry('2026-12-07', { waistCm: 84, abdomenCm: 90, hipCm: 100 })],
      catalog,
    );
    expect(withData?.columns).toContain('Abdomen (cm)');
    const at = withData?.columns.indexOf('Abdomen (cm)') as number;
    expect(withData?.columns[at - 1]).toBe('Cintura (cm)');
    expect(withData?.columns[at + 1]).toBe('Cadera (cm)');
    expect(withData?.footer?.[at]).toBe('-2');
    const [without] = buildTrackingTables([entry('2026-12-07', { waistCm: 84 })], catalog);
    expect(without?.columns).not.toContain('Abdomen (cm)');
  });

  it('splits many metrics into tables of at most 8 columns plus the date', () => {
    const tables = buildTrackingTables(
      [
        entry('2026-12-07', {
          bodyFatPct: 20, visceralFat: 5, muscleMassKg: 30, musclePct: 40, bodyAge: 30,
          basalMetabolismKcal: 1400, dailyCaloriesKcal: 1800, waistCm: 80, hipCm: 90,
        }),
      ],
      catalog,
    );
    expect(tables).toHaveLength(2);
    expect(tables[0]?.columns).toHaveLength(9);
    expect(tables[1]?.columns[0]).toBe('Fecha');
  });
});
