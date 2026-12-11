import { describe, expect, it } from 'vitest';
import { dietReducer, type DietDraft } from './dietDraft';

const empty: DietDraft = { days: {}, notes: '' };
const addMeal = (state: DietDraft) => dietReducer(state, { type: 'addMeal', day: 'mon' });
const addItem = (state: DietDraft) => dietReducer(state, { type: 'addItem', day: 'mon', meal: 0 });
const times = (state: DietDraft, count: number, step: (s: DietDraft) => DietDraft) =>
  Array.from({ length: count }).reduce<DietDraft>((current) => step(current), state);

describe('dietReducer', () => {
  it('starts a meal with one empty food', () => {
    expect(addMeal(empty).days.mon?.meals).toEqual([{ name: '', notes: '', items: [{ foodName: '', portion: '' }] }]);
    expect(empty.days).toEqual({});
  });

  it('stops at 10 meals and 20 foods', () => {
    const meals = times(empty, 10, addMeal);
    expect(addMeal(meals)).toBe(meals);
    const items = times(addMeal(empty), 19, addItem);
    expect(items.days.mon?.meals[0]?.items).toHaveLength(20);
    expect(addItem(items)).toBe(items);
  });

  it('writes and removes meals and foods', () => {
    let state = dietReducer(addMeal(empty), { type: 'setMeal', day: 'mon', meal: 0, changes: { name: 'Desayuno' } });
    state = dietReducer(state, { type: 'setItem', day: 'mon', meal: 0, item: 0, changes: { foodName: 'Avena' } });
    expect(state.days.mon?.meals[0]).toMatchObject({ name: 'Desayuno', items: [{ foodName: 'Avena', portion: '' }] });
    expect(dietReducer(state, { type: 'removeItem', day: 'mon', meal: 0, item: 0 }).days.mon?.meals[0]?.items).toEqual([]);
    expect(dietReducer(state, { type: 'removeMeal', day: 'mon', meal: 0 }).days.mon?.meals).toEqual([]);
    expect(dietReducer(state, { type: 'clearDay', day: 'mon' }).days).toEqual({});
    expect(dietReducer(state, { type: 'setNotes', notes: 'Agua' }).notes).toBe('Agua');
  });
});
