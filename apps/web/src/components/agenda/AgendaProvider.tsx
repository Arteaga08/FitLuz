'use client';

import type { CalendarEventDto } from '@app/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { openRecord } from '@/components/patients/useFileParams';
import { preloadWhenIdle } from '@/components/ui/deferred';
import { EventDetailDialog, preloadEventDetail } from './EventDetailDialog';
import { EventFormDialog, preloadEventForm, type AppointmentPreset, type FormTarget } from './EventFormDialog';

type AgendaActions = {
  newAppointment: (preset?: AppointmentPreset) => void;
  newTask: () => void;
  openEvent: (event: CalendarEventDto) => void;
  /** For a change made outside these dialogs. */
  changed: () => void;
  /** Grows every time an event changes, so the views load again. */
  revision: number;
};

type Open = FormTarget | { type: 'detail'; event: CalendarEventDto };

const AgendaContext = createContext<AgendaActions>({
  newAppointment: () => {},
  newTask: () => {},
  openEvent: () => {},
  changed: () => {},
  revision: 0,
});

// The agenda dialogs live here, so the "+" can open them from any section.
const AgendaProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<Open | null>(null);
  const [revision, setRevision] = useState(0);
  const touch = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => preloadWhenIdle(preloadEventForm, preloadEventDetail), []);

  const actions = useMemo(
    () => ({
      newAppointment: (preset?: AppointmentPreset) => setOpen({ type: 'appointment', ...preset }),
      newTask: () => setOpen({ type: 'task' }),
      openEvent: (event: CalendarEventDto) => setOpen({ type: 'detail', event }),
      changed: touch,
      revision,
    }),
    [revision, touch],
  );

  // A dialog that closes because another one takes its place must not close that one too.
  const closeForm = useCallback(() => setOpen((current) => (current?.type === 'detail' ? current : null)), []);
  const closeDetail = useCallback(() => setOpen((current) => (current?.type === 'detail' ? null : current)), []);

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
