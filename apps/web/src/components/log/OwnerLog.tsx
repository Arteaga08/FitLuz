'use client';

import type { OwnerRoutineDto } from '@app/shared';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { PageSkeleton } from '@/components/shell/PageSkeleton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { meApi } from '@/lib/api/me';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { OwnerRecords } from './OwnerRecords';
import { OwnerSession } from './OwnerSession';
import { RoutineDialog } from './RoutineDialog';
import { RoutinesList } from './RoutinesList';

const text = messages.ownerLog;

type Tab = 'routines' | 'week' | 'history';
const TABS = [
  { value: 'routines', label: text.tabs.routines },
  { value: 'week', label: text.tabs.week },
  { value: 'history', label: text.tabs.history },
] as const;

// What the form is on: a routine of hers, or a new one (null).
type Editing = OwnerRoutineDto | null;

const OwnerLog = () => {
  const [tab, setTab] = useState<Tab>('routines');
  const [running, setRunning] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [formOpen, setFormOpen] = useState(false);
  const edit = (routine: OwnerRoutineDto | null) => {
    setEditing(routine);
    setFormOpen(true);
  };
  const [version, setVersion] = useState(0);
  const routines = useResource('me-routines', meApi.routines, String(version));

  if (routines.error && routines.data === undefined) return <LoadError message={routines.error} onRetry={routines.retry} />;
  if (routines.data === undefined) return <PageSkeleton />;

  const { today } = routines.data;
  const list = routines.data.routines;
  const current = running === null ? undefined : list.find((routine) => routine.id === running);
  const reload = () => setVersion((value) => value + 1);

  return (
    <div className="flex flex-col gap-4">
      {current ? (
        <OwnerSession routine={current} today={today} onBack={() => setRunning(null)} onEdit={() => edit(current)} />
      ) : (
        <>
          <SegmentedControl label={text.tabsLabel} options={TABS} value={tab} onChange={setTab} />
          {routines.error && <LoadError message={routines.error} onRetry={routines.retry} />}
          {tab === 'routines' && (
            <RoutinesList
              data={routines.data}
              onStart={setRunning}
              onEdit={(id) => edit(id === null ? null : (list.find((routine) => routine.id === id) ?? null))}
            />
          )}
          {tab !== 'routines' && <OwnerRecords view={tab} routines={list} today={today} />}
        </>
      )}
      <RoutineDialog
        open={formOpen}
        routine={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          reload();
        }}
        onRemoved={(id) => {
          setFormOpen(false);
          if (id === running) setRunning(null);
          reload();
        }}
      />
    </div>
  );
};

export { OwnerLog };
