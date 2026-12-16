import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { messages } from '@/lib/messages/es-MX';
import type { TemplateItem } from '@/lib/api/templates';
import { dietSummary, routineSummary } from '@/lib/plans/templateDraft';

const text = messages.library.templates;

/** "3 días · 12 ejercicios" or "5 días · 18 comidas". */
const summaryLine = (item: TemplateItem): string => {
  if (item.kind === 'routine') {
    const { days, things } = routineSummary(item.dto);
    return text.summary(text.days(days), text.exercises(things));
  }
  const { days, things } = dietSummary(item.dto);
  return text.summary(text.days(days), text.meals(things));
};

const TemplateRow = ({ item, onOpen }: { item: TemplateItem; onOpen: () => void }) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-[68px] w-full items-center gap-3 px-4 py-2.5 text-left -outline-offset-4 hover:bg-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{item.dto.name}</span>
        <span className="block truncate text-[0.8125rem] text-muted">{summaryLine(item)}</span>
      </span>
      <CaretRightIcon weight="bold" size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </button>
  </li>
);

export { TemplateRow };
