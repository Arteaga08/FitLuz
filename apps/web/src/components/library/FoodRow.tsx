import type { FoodDto } from '@app/shared';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { messages } from '@/lib/messages/es-MX';

const FoodRow = ({ food, onOpen }: { food: FoodDto; onOpen: () => void }) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[68px] w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-4 hover:bg-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{food.name}</span>
        <span className="block truncate text-[0.8125rem] text-muted">
          {food.defaultPortion || messages.library.foods.noPortion}
        </span>
      </span>
      <CaretRightIcon weight="bold" size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </button>
  </li>
);

export { FoodRow };
