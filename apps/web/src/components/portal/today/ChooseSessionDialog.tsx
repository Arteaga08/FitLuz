import type { ResolvedDay } from '@app/shared';
import { Dialog } from '@/components/ui/Dialog';
import { formatCalendarWeekday } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';

const text = messages.today;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type ChooseSessionDialogProps = {
  open: boolean;
  /** The days of the week that have a routine. */
  days: ResolvedDay[];
  today: string;
  onChoose: (date: string) => void;
  onClose: () => void;
};

const ChooseSessionDialog = ({ open, days, today, onChoose, onClose }: ChooseSessionDialogProps) => (
  <Dialog open={open} onClose={onClose} title={text.chooseTitle}>
    <p className="mb-3 text-muted">{text.chooseText}</p>
    <ul className="flex flex-col gap-1.5">
      {days.map((day) => (
        <li key={day.date}>
          <button
            type="button"
            onClick={() => onChoose(day.date)}
            className="flex min-h-12 w-full flex-col items-start justify-center rounded-control bg-raised px-4 py-2 text-left hover:bg-brand-soft"
          >
            <span className="font-semibold">{day.session?.title}</span>
            <span className="text-[0.8125rem] text-muted">
              {day.date === today ? `${text.todayPrefix} · ` : ''}
              {capitalize(formatCalendarWeekday(day.date))}
            </span>
          </button>
        </li>
      ))}
    </ul>
  </Dialog>
);

export { ChooseSessionDialog };
