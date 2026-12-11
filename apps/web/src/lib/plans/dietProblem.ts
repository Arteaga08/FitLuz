import type { Weekday } from '@app/shared';
import type { DietDraft } from './dietDraft';
import { WEEKDAYS } from './weekdays';

/** Where the diet cannot be saved: a meal without name, or a portion (`item`) without food. */
type DietProblem = { day: Weekday; meal: number; item?: number };

// Rows with nothing written are left out when saving, so they are not a problem.
const findDietProblem = ({ days }: DietDraft): DietProblem | null => {
  for (const day of WEEKDAYS) {
    for (const [meal, { name, dish, notes, items }] of (days[day]?.meals ?? []).entries()) {
      const item = items.findIndex((row) => !row.foodName.trim() && row.portion.trim());
      const written = dish?.trim() || notes.trim() || items.some((row) => row.foodName.trim() || row.portion.trim());
      if (!name.trim() && written) return { day, meal };
      if (item >= 0) return { day, meal, item };
    }
  }
  return null;
};

export { findDietProblem };
export type { DietProblem };
