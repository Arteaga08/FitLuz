import type { Weekday } from '@app/shared';
import { EraserIcon } from '@/components/icons/glyphs/EraserIcon';
import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { dayName } from './DayPicker';

/** `onClear` only once the day has something to lose. */
const DayHeader = ({ day, onClear }: { day: Weekday; onClear?: (() => void) | undefined }) => (
  <div className="flex min-h-11 items-center justify-between gap-2">
    <h3 className="text-base font-semibold">{dayName(day)}</h3>
    {onClear && (
      <Button variant="ghost" onClick={onClear}>
        <EraserIcon weight="bold" size={18} aria-hidden="true" />
        {messages.routineEditor.clearDay}
      </Button>
    )}
  </div>
);

export { DayHeader };
