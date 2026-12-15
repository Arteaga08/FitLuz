import type { PlanDetail, Weekday } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { PatientPlanDocument } from '../../src/pdf/documents/PatientPlanDocument';
import { renderPdf } from '../../src/pdf/renderPdf';
import { branding, move, samplePlanView } from './sampleViews';

const WEEK: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const routineOf = (trainingDays: number, exercises: number, notes = ''): PlanDetail['routine'] => ({
  baseWeek: WEEK.slice(0, trainingDays).map((weekday) => ({
    weekday,
    title: 'Pierna y glúteo',
    exercises: Array.from({ length: exercises }, () => move('Sentadilla búlgara', 'Mancuernas', notes)),
  })),
  overrides: [{ weekNumber: 2, weekday: 'mon', session: null }],
});

const viewOf = (routine: PlanDetail['routine']) => samplePlanView({ diet: { days: [], notes: '' }, routine });

const pagesOf = async (routine: PlanDetail['routine']): Promise<number> => {
  const buffer = await renderPdf(PatientPlanDocument({ view: viewOf(routine), branding }));
  return buffer.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;
};

// Page 1 is the consultation, so a routine on a single sheet makes a two page document.
describe('weekly routine on one sheet', () => {
  it.each([
    ['six exercises a day', routineOf(5, 6)],
    ['eight exercises a day', routineOf(5, 8)],
    ['eight exercises every day of the week', routineOf(7, 8)],
    ['nine exercises a day', routineOf(5, 9)],
    ['six exercises with a note each', routineOf(5, 6, 'Baja en 3 segundos')],
  ])('fits %s', async (_, routine) => {
    expect(await pagesOf(routine)).toBe(2);
  });

  it('keeps the normal size when there is room', () => {
    expect(viewOf(routineOf(5, 4)).routine?.scale).toBe(1);
  });

  it('tightens the layout when the sets of each exercise take several lines', () => {
    const mixed = ['warmup', 'working', 'failure', 'drop'].map((type, index) => ({ type, reps: `${12 - index}`, load: '40 kg', durationSeconds: null }));
    const routine = routineOf(5, 6);
    routine.baseWeek.forEach((day) => day.exercises.forEach((entry) => (entry.series = mixed as typeof entry.series)));
    expect(viewOf(routineOf(5, 6)).routine?.scale).toBeGreaterThan(viewOf(routine).routine?.scale ?? 1);
  });

  it('goes on to a second sheet, in normal size, rather than printing unreadable text', async () => {
    const routine = routineOf(5, 14);
    expect(viewOf(routine).routine?.scale).toBe(1);
    expect(await pagesOf(routine)).toBeGreaterThan(2);
  });
});
