import type { DietContent } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { PatientPlanDocument } from '../../src/pdf/documents/PatientPlanDocument';
import { renderPdf } from '../../src/pdf/renderPdf';
import { branding, samplePlanView } from './sampleViews';

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const NOTES = 'Toma 2 litros de agua al día. Puedes cambiar la comida de un día por la de otro. Verduras verdes sin límite.';

const dietOf = (meals: string[], itemsPerMeal: number): DietContent => ({
  days: WEEK.map((weekday) => ({
    weekday,
    meals: meals.map((name) => ({
      name,
      notes: '',
      items: Array.from({ length: itemsPerMeal }, () => ({ foodName: 'Pechuga de pollo a la plancha', portion: '150 g' })),
    })),
  })),
  notes: NOTES,
});

const viewOf = (diet: DietContent) => samplePlanView({ diet, routine: { baseWeek: [], overrides: [] } });

const pagesOf = async (diet: DietContent): Promise<number> => {
  const buffer = await renderPdf(PatientPlanDocument({ view: viewOf(diet), branding }));
  return buffer.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;
};

const FIVE = ['Desayuno', 'Colación matutina', 'Comida', 'Colación vespertina', 'Cena'];

// Page 1 is the consultation, so a diet on a single sheet makes a two page document.
describe('weekly diet on one sheet', () => {
  it.each([
    ['five meals of one food', dietOf(FIVE, 1)],
    ['five meals of two foods', dietOf(FIVE, 2)],
    ['five meals of three foods', dietOf(FIVE, 3)],
    ['six meals of two foods', dietOf([...FIVE, 'Colación nocturna'], 2)],
  ])('fits %s', async (_, diet) => {
    expect(await pagesOf(diet)).toBe(2);
  });

  it('keeps the normal letter size when there is room', () => {
    expect(viewOf(dietOf(['Desayuno', 'Comida', 'Cena'], 2)).diet?.fontSize).toBe(11.5);
  });

  it('goes on to a second sheet, in normal size, rather than printing unreadable text', async () => {
    const diet = dietOf([...FIVE, 'A', 'B', 'C', 'D', 'E'], 6);
    expect(viewOf(diet).diet?.fontSize).toBe(11.5);
    expect(await pagesOf(diet)).toBeGreaterThan(2);
  });
});
