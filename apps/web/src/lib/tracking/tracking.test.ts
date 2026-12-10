import type { MeasurementDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { chartGeometry } from './chartGeometry';
import { formatDiff, formatValue } from './format';
import { historyWindow } from './history';
import { latestAgainstPrevious } from './latest';
import {
  emptyMeasurementForm,
  toChanges,
  toCreateInput,
  toMeasurementForm,
  validateMeasurement,
} from './measurementForm';
import { metricOf, METRICS } from './metrics';

const measurement = (date: string, extra: Partial<MeasurementDto> = {}): MeasurementDto => ({
  id: date,
  patientId: 'a1',
  date,
  weightKg: 70,
  bmi: 26,
  heightCmSnapshot: 164,
  custom: [],
  notes: '',
  createdAt: `${date}T12:00:00.000Z`,
  updatedAt: `${date}T12:00:00.000Z`,
  ...extra,
});

describe('metrics', () => {
  it('lists the nine measures in the order of the spec', () => {
    expect(METRICS.map((metric) => metric.label)).toEqual([
      'Peso',
      'Grasa corporal',
      'Grasa visceral',
      'IMC',
      'Músculo',
      'Metabolismo basal',
      'Cintura',
      'Abdomen',
      'Cadera',
    ]);
  });
});

describe('format', () => {
  it('writes numbers like the mockup', () => {
    expect(formatValue(metricOf('weightKg'), 70)).toBe('70.0');
    expect(formatValue(metricOf('waistCm'), 76)).toBe('76');
    expect(formatValue(metricOf('basalMetabolismKcal'), 1431)).toBe('1,431');
    expect(formatValue(metricOf('weightKg'), 68.45)).toBe('68.45');
  });

  it('signs the difference with a real minus', () => {
    expect(formatDiff(metricOf('weightKg'), -1.6)).toBe('−1.6');
    expect(formatDiff(metricOf('musclePct'), 0.5)).toBe('+0.5');
    expect(formatDiff(metricOf('waistCm'), 0)).toBe('0');
  });
});

describe('latest against previous', () => {
  it('compares the two newest records, metric by metric', () => {
    const result = latestAgainstPrevious([
      measurement('2026-12-01', { weightKg: 68.4, waistCm: 76 }),
      measurement('2026-11-03', { weightKg: 70 }),
    ]);

    expect(result?.previousDate).toBe('2026-11-03');
    expect(result?.rows[0]).toMatchObject({ value: 68.4, diff: -1.6 });
    expect(result?.rows.find((row) => row.metric.key === 'waistCm')).toMatchObject({ value: 76, diff: null });
    expect(result?.rows.find((row) => row.metric.key === 'hipCm')).toMatchObject({ value: null, diff: null });
  });

  it('has no differences with a single record and nothing without records', () => {
    const only = latestAgainstPrevious([measurement('2026-12-01')]);
    expect(only?.previousDate).toBeNull();
    expect(only?.rows[0]?.diff).toBeNull();
    expect(latestAgainstPrevious([])).toBeNull();
  });
});

describe('history window', () => {
  const items = ['f', 'e', 'd', 'c', 'b', 'a'];

  it('shows the newest first and moves a page at a time', () => {
    expect(historyWindow(items, 0, 4)).toMatchObject({ items: ['f', 'e', 'd', 'c'], older: 4, newer: null });
    expect(historyWindow(items, 4, 4)).toMatchObject({ items: ['b', 'a'], older: null, newer: 0 });
    expect(historyWindow(items, 3, 3)).toMatchObject({ items: ['c', 'b', 'a'], older: null, newer: 0 });
  });

  it('comes back to something when records were removed', () => {
    expect(historyWindow(['a'], 4, 4)).toMatchObject({ items: ['a'], older: null, newer: null });
  });
});

describe('measurement form', () => {
  const today = '2026-12-10';
  const filled = { ...emptyMeasurementForm(today), weightKg: '68,4', waistCm: '76' };

  it('starts today and needs only the weight', () => {
    expect(emptyMeasurementForm(today).date).toBe(today);
    expect(validateMeasurement(emptyMeasurementForm(today), today)).toEqual({ weightKg: 'Escribe el peso (kg).' });
    expect(validateMeasurement(filled, today)).toEqual({});
  });

  it('points at each wrong field', () => {
    const errors = validateMeasurement(
      {
        ...filled,
        date: '2026-12-11',
        weightKg: '500',
        bodyFatPct: 'doce',
        basalMetabolismKcal: '1,431',
        waistCm: '76.123',
        notes: '<b>hola</b>',
      },
      today,
    );

    expect(errors).toEqual({
      date: 'La fecha no puede ser futura.',
      weightKg: 'Debe estar entre 20 y 350.',
      bodyFatPct: 'Escribe solo números.',
      basalMetabolismKcal: 'Escribe solo números.',
      waistCm: 'Usa máximo dos decimales.',
      notes: 'No uses etiquetas ni código HTML.',
    });
    expect(validateMeasurement({ ...filled, basalMetabolismKcal: '1431.5' }, today)).toEqual({
      basalMetabolismKcal: 'Escribe un número sin decimales.',
    });
  });

  it('sends only what was written when creating', () => {
    expect(toCreateInput(filled)).toEqual({ date: today, weightKg: 68.4, waistCm: 76 });
    expect(toCreateInput({ ...filled, notes: ' Bien ' })).toMatchObject({ notes: 'Bien' });
  });

  it('sends only the changes when editing, with null to empty a field', () => {
    const saved = measurement('2026-11-03', { weightKg: 70, waistCm: 78, notes: 'Antes' });
    const form = toMeasurementForm(saved);

    expect(toChanges(form, saved)).toEqual({});
    expect(toChanges({ ...form, waistCm: '', hipCm: '99', notes: '' }, saved)).toEqual({
      waistCm: null,
      hipCm: 99,
      notes: '',
    });
    expect(toChanges({ ...form, date: '2026-11-04', weightKg: '69.5' }, saved)).toEqual({
      date: '2026-11-04',
      weightKg: 69.5,
    });
  });
});

describe('chart geometry', () => {
  const size = { width: 600, height: 160 };
  const points = (values: number[]) => values.map((value, index) => ({ date: `2026-${String(index + 1).padStart(2, '0')}-01`, value }));

  it('puts the highest value on top and spreads by date', () => {
    const chart = chartGeometry(points([74, 70]), size);
    expect(chart.points[0]!.y).toBeLessThan(chart.points[1]!.y);
    expect(chart.points[0]!.x).toBeLessThan(chart.points[1]!.x);
    expect(chart.points[1]!.x).toBeLessThanOrEqual(size.width);
  });

  it('keeps a flat line inside the box', () => {
    const [first] = chartGeometry(points([6, 6, 6]), size).points;
    expect(first!.y).toBeGreaterThan(0);
    expect(first!.y).toBeLessThan(size.height);
  });

  it('keeps the number of a point that is both the first and the highest', () => {
    const falling = chartGeometry(points([12, 11, 10, 9, 8, 7, 6, 5]), size).points;
    expect(falling[0]!.showValue).toBe(true);
    expect(falling.at(-1)!.showValue).toBe(true);
  });

  it('labels every point when few, and only the ones that matter when many', () => {
    expect(chartGeometry(points([3, 2, 1]), size).points.every((point) => point.showValue)).toBe(true);
    const many = chartGeometry(points([9, 8, 12, 7, 6, 2, 5, 4, 8, 7, 6, 5]), size);
    expect(many.points.filter((point) => point.showValue).map((point) => point.value)).toEqual([9, 12, 2, 5]);
    const dated = many.points.filter((point) => point.showDate).map((point) => point.x);
    expect(dated.slice(1).every((x, index) => x - dated[index]! >= 54)).toBe(true);
    expect(many.points.at(-1)!.showDate).toBe(true);
  });
});
