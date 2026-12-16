'use client';

import type { OwnerRoutineDto } from '@app/shared';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { ownerCapabilities } from '@/components/workout/capabilities';
import { WorkoutSession } from '@/components/workout/WorkoutSession';
import { meApi } from '@/lib/api/me';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';

const text = messages.ownerLog;

type OwnerSessionProps = {
  routine: OwnerRoutineDto;
  /** The calendar day of the practice: she trains on the day it is. */
  today: string;
  onBack: () => void;
  onEdit: () => void;
};

// One routine, trained today. She can add exercises and sets for this training only: the routine does not change.
const OwnerSession = ({ routine, today, onBack, onEdit }: OwnerSessionProps) => {
  const [reloads, setReloads] = useState(0);
  const log = useResource(`me-log-${routine.id}-${routine.updatedAt}-${today}-${reloads}`, () => meApi.routineLog(routine.id, today));

  if (log.error) return <LoadError message={log.error} onRetry={log.retry} />;
  if (log.data === undefined) return <PageSkeleton />;

  return (
    <WorkoutSession
      // Another routine, a change to it or a reload starts the screen over.
      key={`${routine.id}-${routine.updatedAt}-${reloads}`}
      date={today}
      sessionDay={today}
      session={{ title: routine.name, exercises: routine.exercises }}
      log={log.data}
      save={(body) => meApi.saveRoutineLog(routine.id, today, body)}
      capabilities={ownerCapabilities}
      heading={routine.name}
      headerExtra={
        <Button variant="secondary" onClick={onEdit}>
          <PencilSimpleIcon weight="bold" size={18} aria-hidden="true" />
          {text.edit}
        </Button>
      }
      onBack={onBack}
      onReload={() => setReloads((value) => value + 1)}
    />
  );
};

export { OwnerSession };
