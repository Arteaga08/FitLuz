import type { DietMeal } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { findDietProblem } from './dietProblem';

const meal = (changes: Partial<DietMeal> = {}): DietMeal => ({ name: 'Cena', notes: '', items: [], ...changes });

describe('findDietProblem', () => {
  it('accepts complete meals and rows never written', () => {
    expect(findDietProblem({ days: { mon: { meals: [meal(), meal({ name: '', items: [{ foodName: ' ', portion: '' }] })] } }, notes: '' })).toBeNull();
  });

  it('asks for the name of a meal that has something in it', () => {
    const diet = { days: { fri: { meals: [meal(), meal({ name: ' ', items: [{ foodName: 'Avena', portion: '' }] })] } }, notes: '' };
    expect(findDietProblem(diet)).toEqual({ day: 'fri', meal: 1 });
  });

  it('asks for the food of a row that only has a portion, first day first', () => {
    const items = [{ foodName: '', portion: '1 taza' }];
    const diet = { days: { sun: { meals: [meal({ name: '', notes: 'x' })] }, tue: { meals: [meal({ items })] } }, notes: '' };
    expect(findDietProblem(diet)).toEqual({ day: 'tue', meal: 0, item: 0 });
  });
});

describe('findDietProblem and the dish', () => {
  it('asks for the name of a meal that only has a dish', () => {
    expect(findDietProblem({ days: { mon: { meals: [meal({ name: '', dish: 'Avocado toast' })] } }, notes: '' })).toEqual({ day: 'mon', meal: 0 });
  });
});
