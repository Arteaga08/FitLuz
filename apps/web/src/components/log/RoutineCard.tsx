import type { OwnerRoutineDto } from '@app/shared';
import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { PlayIcon } from '@/components/icons/glyphs/PlayIcon';
import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { WEEKDAYS } from '@/lib/plans/weekdays';

const text = messages.ownerLog;
const dayNames = messages.ui.weekdayNames;

type RoutineCardProps = {
  routine: OwnerRoutineDto;
  /** Falls on today by the weekdays she picked. */
  isToday: boolean;
  onStart: () => void;
  onEdit: () => void;
};

const daysLine = (routine: OwnerRoutineDto): string =>
  routine.weekdays.length === 0 ? text.noDays : text.daysOf(routine.weekdays.map((day) => dayNames[WEEKDAYS.indexOf(day)] ?? ''));

const RoutineCard = ({ routine, isToday, onStart, onEdit }: RoutineCardProps) => (
  <li className="flex flex-col gap-2 rounded-panel bg-surface p-[18px]">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-xl font-semibold break-words">{routine.name}</h2>
      {isToday && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold text-brand-strong">
          <CalendarBlankIcon weight="bold" size={14} aria-hidden="true" />
          {text.today}
        </span>
      )}
    </div>
    <p className="text-[0.8125rem] text-muted">{daysLine(routine)}</p>
    <p>{routine.exercises.length === 0 ? text.noExercises : routine.exercises.map((exercise) => exercise.nameSnapshot).join(' · ')}</p>
    <div className="mt-1 flex flex-wrap gap-2">
      <Button onClick={onStart} aria-label={`${text.start} ${routine.name}`}>
        <PlayIcon weight="bold" size={18} aria-hidden="true" />
        {text.start}
      </Button>
      <Button variant="secondary" onClick={onEdit} aria-label={`${text.edit} ${routine.name}`}>
        <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" />
        {text.edit}
      </Button>
    </div>
  </li>
);

export { RoutineCard };
export type { RoutineCardProps };
