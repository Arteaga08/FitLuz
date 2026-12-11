import type { DietItem, DietMeal, Weekday } from '@app/shared';
import { MAX_ITEMS_PER_MEAL, MAX_MEALS_PER_DAY } from '@/lib/library/limits';

type MenuDraft = { meals: DietMeal[] };
type DietDraft = { days: Partial<Record<Weekday, MenuDraft>>; notes: string };

type DietAction =
  | { type: 'setNotes'; notes: string }
  | ({ day: Weekday } & (
      | { type: 'clearDay' }
      | { type: 'addMeal' }
      | { type: 'removeMeal'; meal: number }
      | { type: 'setMeal'; meal: number; changes: Partial<Pick<DietMeal, 'name' | 'dish' | 'notes'>> }
      | { type: 'addItem'; meal: number }
      | { type: 'removeItem'; meal: number; item: number }
      | { type: 'setItem'; meal: number; item: number; changes: Partial<DietItem> }
    ));

const emptyItem = (): DietItem => ({ foodName: '', portion: '' });

// Returns the same state when the action is not allowed.
const dietReducer = (state: DietDraft, action: DietAction): DietDraft => {
  if (action.type === 'setNotes') return { ...state, notes: action.notes };

  const menu = state.days[action.day] ?? { meals: [] };
  const withMeals = (meals: DietMeal[]): DietDraft => ({ ...state, days: { ...state.days, [action.day]: { meals } } });
  const withMeal = (index: number, change: (meal: DietMeal) => DietMeal): DietDraft => {
    const current = menu.meals[index];
    if (!current) return state;
    const next = change(current);
    return next === current ? state : withMeals(menu.meals.map((meal, i) => (i === index ? next : meal)));
  };

  switch (action.type) {
    case 'clearDay': {
      const days = { ...state.days };
      delete days[action.day];
      return { ...state, days };
    }
    case 'addMeal':
      if (menu.meals.length >= MAX_MEALS_PER_DAY) return state;
      return withMeals([...menu.meals, { name: '', notes: '', items: [emptyItem()] }]);
    case 'removeMeal':
      return withMeals(menu.meals.filter((_, i) => i !== action.meal));
    case 'setMeal':
      return withMeal(action.meal, (meal) => ({ ...meal, ...action.changes }));
    case 'addItem':
      return withMeal(action.meal, (meal) =>
        meal.items.length >= MAX_ITEMS_PER_MEAL ? meal : { ...meal, items: [...meal.items, emptyItem()] },
      );
    case 'removeItem':
      return withMeal(action.meal, (meal) => ({ ...meal, items: meal.items.filter((_, i) => i !== action.item) }));
    case 'setItem':
      return withMeal(action.meal, (meal) => ({
        ...meal,
        items: meal.items.map((item, i) => (i === action.item ? { ...item, ...action.changes } : item)),
      }));
  }
};

export { dietReducer };
export type { DietAction, DietDraft, MenuDraft };
