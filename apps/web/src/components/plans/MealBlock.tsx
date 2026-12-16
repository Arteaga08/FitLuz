'use client';

import type { DietMeal, Weekday } from '@app/shared';
import { TrashIcon } from '@/components/icons/glyphs/TrashIcon';
import { XIcon } from '@/components/icons/glyphs/XIcon';
import { useId } from 'react';
import { fieldBox } from '@/components/ui/fieldClasses';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { MAX_ITEMS_PER_MEAL, MEAL_DISH_MAX, MEAL_NAME_MAX, MEAL_NOTES_MAX } from '@/lib/library/limits';
import { messages } from '@/lib/messages/es-MX';
import type { DietAction } from '@/lib/plans/dietDraft';
import type { DietProblem } from '@/lib/plans/dietProblem';
import { FoodField } from './FoodField';
import { PortionCells } from './PortionCells';
import { WideButton } from './WideButton';

type MealBlockProps = {
  day: Weekday;
  index: number;
  meal: DietMeal;
  /** What stops the save, when it is in this meal. */
  problem: DietProblem | undefined;
  dispatch: (action: DietAction) => void;
};

const text = messages.dietEditor;
// Food, amount, measure and remove in one line; in a narrow box the portion goes below its food.
const columns =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_2.75rem] items-center gap-1.5 @min-[520px]:grid-cols-[minmax(0,2fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_2.75rem]';
const iconButton = 'grid size-11 shrink-0 place-items-center rounded-control hover:bg-raised';

const MealBlock = ({ day, index, meal, problem, dispatch }: MealBlockProps) => {
  const id = useId();
  const at = { day, meal: index };
  const noName = problem !== undefined && problem.item === undefined;

  return (
    <li className="flex flex-col gap-2.5 py-4">
      <div className="flex items-center gap-2">
        <input
          aria-label={text.mealName}
          aria-invalid={noName || undefined}
          aria-describedby={noName ? `${id}-name` : undefined}
          placeholder={text.mealPlaceholder}
          maxLength={MEAL_NAME_MAX}
          autoComplete="off"
          value={meal.name}
          onChange={(event) => dispatch({ ...at, type: 'setMeal', changes: { name: event.target.value } })}
          className={`${fieldBox} h-11 min-w-0 flex-1 font-semibold`}
        />
        <button type="button" aria-label={text.removeMeal(index + 1)} onClick={() => dispatch({ ...at, type: 'removeMeal' })} className={iconButton}>
          <TrashIcon weight="bold" size={18} aria-hidden="true" />
        </button>
      </div>
      {noName && <InlineError id={`${id}-name`}>{text.errors.mealName}</InlineError>}
      <TextField
        label={text.dish}
        maxLength={MEAL_DISH_MAX}
        placeholder={text.dishPlaceholder}
        autoComplete="off"
        value={meal.dish ?? ''}
        onChange={(event) => dispatch({ ...at, type: 'setMeal', changes: { dish: event.target.value } })}
      />
      <div className="@container flex flex-col gap-3 @min-[520px]:gap-1.5">
        <div aria-hidden="true" className={`${columns} text-center text-[0.8125rem] text-muted @max-[519px]:hidden`}>
          <span>{text.food}</span>
          <span>{text.amount}</span>
          <span>{text.unit}</span>
        </div>
        {meal.items.map((item, row) => {
          const noFood = problem?.item === row;
          return (
            <div key={row} className="flex flex-col gap-1.5">
              <div className={columns}>
                <div className="col-span-2 min-w-0 @min-[520px]:col-span-1">
                  <FoodField
                    label={text.foodOf(row + 1)}
                    value={item.foodName}
                    invalid={noFood}
                    describedBy={noFood ? `${id}-food` : undefined}
                    onChange={(foodName) => dispatch({ ...at, type: 'setItem', item: row, changes: { foodName } })}
                  />
                </div>
                <PortionCells
                  row={row + 1}
                  value={item.portion}
                  onChange={(portion) => dispatch({ ...at, type: 'setItem', item: row, changes: { portion } })}
                />
                <button
                  type="button"
                  aria-label={text.removeItem(row + 1)}
                  onClick={() => dispatch({ ...at, type: 'removeItem', item: row })}
                  className={`${iconButton} col-start-3 row-start-1 @min-[520px]:col-start-4`}
                >
                  <XIcon weight="bold" size={18} aria-hidden="true" />
                </button>
              </div>
              {noFood && <InlineError id={`${id}-food`}>{text.errors.food}</InlineError>}
            </div>
          );
        })}
      </div>
      <WideButton disabled={meal.items.length >= MAX_ITEMS_PER_MEAL} onClick={() => dispatch({ ...at, type: 'addItem' })}>
        {text.addItem}
      </WideButton>
      <TextField
        label={messages.routineEditor.notes}
        maxLength={MEAL_NOTES_MAX}
        placeholder={messages.routineEditor.optional}
        autoComplete="off"
        value={meal.notes}
        onChange={(event) => dispatch({ ...at, type: 'setMeal', changes: { notes: event.target.value } })}
      />
    </li>
  );
};

export { MealBlock };
