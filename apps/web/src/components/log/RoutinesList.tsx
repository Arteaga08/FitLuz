import type { OwnerRoutineListDto } from '@app/shared';
import { BarbellIcon } from '@/components/icons/glyphs/BarbellIcon';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { routinesOn } from '@/lib/log/ownerWeek';
import { messages } from '@/lib/messages/es-MX';
import { RoutineCard } from './RoutineCard';

const text = messages.ownerLog;

// The API takes up to 30 routines (apps/api/src/config/ownerNotebook.ts).
const MAX_ROUTINES = 30;

type RoutinesListProps = {
  data: OwnerRoutineListDto;
  onStart: (routineId: string) => void;
  /** No id is a new routine. */
  onEdit: (routineId: string | null) => void;
};

const RoutinesList = ({ data, onStart, onEdit }: RoutinesListProps) => {
  const todays = new Set(routinesOn(data.routines, data.today).map((routine) => routine.id));
  const full = data.routines.length >= MAX_ROUTINES;

  if (data.routines.length === 0) {
    return <EmptyState icon={BarbellIcon} text={text.none} action={{ label: text.createFirst, onClick: () => onEdit(null) }} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold">{text.routinesTitle}</h2>
      <ul className="flex flex-col gap-3">
        {data.routines.map((routine) => (
          <RoutineCard key={routine.id} routine={routine} isToday={todays.has(routine.id)} onStart={() => onStart(routine.id)} onEdit={() => onEdit(routine.id)} />
        ))}
      </ul>
      <Button variant="secondary" className="w-full" disabled={full} onClick={() => onEdit(null)}>
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {text.add}
      </Button>
      {full && <p className="text-center text-[0.8125rem] text-muted">{text.limit(MAX_ROUTINES)}</p>}
    </div>
  );
};

export { MAX_ROUTINES, RoutinesList };
