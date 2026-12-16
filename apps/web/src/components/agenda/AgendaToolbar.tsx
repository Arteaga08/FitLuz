import { CaretLeftIcon } from '@/components/icons/glyphs/CaretLeftIcon';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { AgendaView } from '@/lib/agenda/range';
import { messages } from '@/lib/messages/es-MX';

const text = messages.agenda;

type AgendaToolbarProps = {
  title: string;
  view: AgendaView;
  views: readonly AgendaView[];
  onToday: () => void;
  onStep: (step: 1 | -1) => void;
  onView: (view: AgendaView) => void;
};

const AgendaToolbar = ({ title, view, views, onToday, onStep, onView }: AgendaToolbarProps) => (
  <div className="flex flex-wrap items-center gap-2">
    <Button variant="secondary" onClick={onToday}>
      {text.today}
    </Button>
    <Button variant="ghost" className="w-11 px-0!" aria-label={text.previous[view]} onClick={() => onStep(-1)}>
      <CaretLeftIcon weight="bold" size={18} aria-hidden="true" />
    </Button>
    <Button variant="ghost" className="w-11 px-0!" aria-label={text.next[view]} onClick={() => onStep(1)}>
      <CaretRightIcon weight="bold" size={18} aria-hidden="true" />
    </Button>
    <h2 aria-live="polite" className="font-display text-xl font-semibold">
      {title}
    </h2>
    <span className="flex-1" />
    <SegmentedControl
      label={text.view}
      options={views.map((value) => ({ value, label: text.views[value] }))}
      value={view}
      onChange={onView}
    />
  </div>
);

export { AgendaToolbar };
