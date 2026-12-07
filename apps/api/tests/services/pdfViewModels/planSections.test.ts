import { describe, expect, it } from 'vitest';
import { buildDietView, buildRoutineView } from '../../../src/services/pdfViewModels/planSections';
import { plan } from './fixtures';

describe('buildRoutineView', () => {
  it('orders the base week from Monday', () => {
    const { baseWeek } = buildRoutineView(plan);
    expect(baseWeek.map((session) => session.heading)).toEqual(['Lunes · Pierna', 'Viernes · Empuje']);
    expect(baseWeek[0]?.table?.rows[0]).toEqual(['Sentadilla\nPierna · Barra', '4', '10-12', '40 kg', '90 s', '—']);
  });

  it('lists exceptions by week with their real date and marks rest days', () => {
    const { overrides } = buildRoutineView(plan);
    expect(overrides.map((session) => session.heading)).toEqual([
      'Semana 2 · Viernes 18 dic 2026 · Ligera',
      'Semana 3 · Lunes 21 dic 2026 · Descanso',
    ]);
    expect(overrides[1]?.table).toBeNull();
  });
});

describe('buildDietView', () => {
  it('formats meals per day', () => {
    expect(buildDietView(plan.diet)).toEqual({
      days: [{ heading: 'Lunes', meals: [{ name: 'Desayuno', items: ['Avena: 1 taza'], notes: 'Sin azúcar' }] }],
      notes: 'Tomar agua',
    });
  });

  it('is null when there is no diet', () => {
    expect(buildDietView({ days: [], notes: '' })).toBeNull();
  });
});
