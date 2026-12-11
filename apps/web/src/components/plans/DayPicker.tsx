import type { Weekday } from '@app/shared';
import { messages } from '@/lib/messages/es-MX';
import { WEEKDAYS } from '@/lib/plans/weekdays';

type DayPickerProps = {
  value: Weekday;
  /** Days that already have something written. */
  filled: readonly Weekday[];
  onChange: (day: Weekday) => void;
};

const text = messages.routineEditor;
const dayName = (day: Weekday) => messages.ui.weekdayNames[WEEKDAYS.indexOf(day)] ?? '';

const DayPicker = ({ value, filled, onChange }: DayPickerProps) => (
  <fieldset>
    <legend className="mb-1.5 text-[0.8125rem] font-semibold">{text.weekday}</legend>
    <div className="grid grid-cols-7 gap-1">
      {WEEKDAYS.map((day) => {
        const name = dayName(day);
        const hasContent = filled.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-label={hasContent ? text.dayFilled(name) : name}
            aria-pressed={day === value}
            onClick={() => onChange(day)}
            className={`h-11 rounded-control border-[1.5px] text-[0.8125rem] font-semibold aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand ${
              hasContent ? 'border-brand-strong shadow-[inset_0_-4px_0_var(--brand-strong)]' : 'border-border'
            }`}
          >
            {name.slice(0, 3)}
          </button>
        );
      })}
    </div>
  </fieldset>
);

export { DayPicker, dayName };
