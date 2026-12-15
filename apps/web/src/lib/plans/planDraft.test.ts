import type { PlanDetail, RoutineExercise } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { toPlanChanges, toPlanDraft } from './planDraft';

const exercise: RoutineExercise = {
  exerciseId: 'e1',
  nameSnapshot: 'Sentadilla',
  categoryNameSnapshot: 'Pierna',
  equipmentNameSnapshot: 'Barra',
  measure: 'reps_weight' as const,
  series: [{ type: 'warmup', reps: '10', load: '20', durationSeconds: null }],
  rest: 90,
  notes: 'Lento',
};
const sent = { exerciseId: 'e1', series: exercise.series, rest: 90, notes: 'Lento' };

const detail = {
  title: 'Fase 1',
  startDate: '2026-12-01',
  endDate: '2026-12-28',
  routine: {
    baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises: [exercise] }],
    overrides: [
      { weekNumber: 2, weekday: 'mon', session: { title: 'Ligera', exercises: [{ ...exercise, rest: null }] } },
      { weekNumber: 3, weekday: 'mon', session: null },
    ],
  },
  diet: { days: [{ weekday: 'tue', meals: [{ name: 'Cena', notes: '', items: [{ foodName: 'Huevo', portion: '2 piezas' }] }] }], notes: 'Agua' },
} as unknown as PlanDetail;

describe('plan draft', () => {
  it('goes back to the API without the copied names and with the exceptions intact', () => {
    expect(toPlanChanges(toPlanDraft(detail))).toEqual({
      title: 'Fase 1',
      startDate: '2026-12-01',
      endDate: '2026-12-28',
      routine: {
        baseWeek: [{ weekday: 'mon', title: 'Pierna', exercises: [sent] }],
        overrides: [
          { weekNumber: 2, weekday: 'mon', session: { title: 'Ligera', exercises: [{ ...sent, rest: null }] } },
          { weekNumber: 3, weekday: 'mon', session: null },
        ],
      },
      diet: detail.diet,
    });
  });

  it('leaves out what was left empty', () => {
    const draft = toPlanDraft(detail);
    draft.routine = { fri: { title: '  ', exercises: [] }, wed: { title: 'Descanso activo', exercises: [] } };
    draft.diet.days = {
      mon: { meals: [{ name: '', notes: '', items: [{ foodName: '', portion: '' }] }] },
      thu: { meals: [{ name: 'Cena', notes: '', items: [{ foodName: ' ', portion: '' }] }] },
    };
    const changes = toPlanChanges(draft);
    expect(changes.routine.baseWeek).toEqual([{ weekday: 'wed', title: 'Descanso activo', exercises: [] }]);
    expect(changes.diet.days).toEqual([{ weekday: 'thu', meals: [{ name: 'Cena', notes: '', items: [] }] }]);
  });
});
