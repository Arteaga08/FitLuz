'use client';

import type { CalendarEventDto } from '@app/shared';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { openRecord } from '@/components/patients/useFileParams';
import { EventDetailDialog } from './EventDetailDialog';
import { EventFormDialog, type FormTarget } from './EventFormDialog';

type AgendaActions = {
  newAppointment: (at?: { day: string; time: string }) => void;
  newTask: () => void;
  openEvent: (event: CalendarEventDto) => void;
  /** Grows every time an event changes, so the views load again. */
  revision: number;
};

type Open = FormTarget | { type: 'detail'; event: CalendarEventDto };

const AgendaContext = createContext<AgendaActions>({
  newAppointment: () => {},
  newTask: () => {},
  openEvent: () => {},
  revision: 0,
});

// The agenda dialogs live here, so the "+" can open them from any section.
const AgendaProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<Open | null>(null);
  const [revision, setRevision] = useState(0);

  const actions = useMemo(
    () => ({
      newAppointment: (at?: { day: string; time: string }) => setOpen({ type: 'appointment', ...at }),
      newTask: () => setOpen({ type: 'task' }),
      openEvent: (event: CalendarEventDto) => setOpen({ type: 'detail', event }),
      revision,
    }),
    [revision],
  );

  // A dialog that closes because another one takes its place must not close that one too.
  const closeForm = useCallback(() => setOpen((current) => (current?.type === 'detail' ? current : null)), []);
  const closeDetail = useCallback(() => setOpen((current) => (current?.type === 'detail' ? null : current)), []);
  const touch = () => setRevision((value) => value + 1);

  return (
    <AgendaContext value={actions}>
      {children}
      <EventFormDialog
        target={open && open.type !== 'detail' ? open : null}
        onClose={closeForm}
        onSaved={(saved) => {
          touch();
          // An edit or a new time goes back to the detail it came from; a new event just closes.
          const cameFromDetail = open?.type === 'edit' || open?.type === 'reschedule';
          setOpen(cameFromDetail ? { type: 'detail', event: saved } : null);
        }}
      />
      <EventDetailDialog
        event={open?.type === 'detail' ? open.event : null}
        onClose={closeDetail}
        onChanged={(event) => {
          touch();
          setOpen({ type: 'detail', event });
        }}
        onEdit={(event) => setOpen({ type: 'edit', event })}
        onReschedule={(event) => setOpen({ type: 'reschedule', event })}
        onOpenRecord={(patientId) => {
          setOpen(null);
          openRecord(patientId);
        }}
      />
    </AgendaContext>
  );
};

const useAgendaActions = () => useContext(AgendaContext);

export { AgendaProvider, useAgendaActions };
