'use client';

import { BarbellIcon, CalendarPlusIcon, CheckSquareIcon, PlusIcon, UserPlusIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { useAgendaActions } from '@/components/agenda/AgendaProvider';
import { usePatientActions } from '@/components/patients/PatientsProvider';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { PlusChoice } from './PlusChoice';
import { ownerSections } from './sections';

const { plus } = messages.owner;

const PlusMenu = () => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { openNewPatient } = usePatientActions();
  const { newAppointment, newTask } = useAgendaActions();
  const thenClose = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <>
      <button
        type="button"
        aria-label={plus.open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="mx-1.5 grid size-14 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-transform duration-150 hover:bg-brand-hover active:scale-[0.97] max-[420px]:mx-0 max-[420px]:size-12 max-[340px]:size-11"
      >
        <PlusIcon weight="bold" size={26} aria-hidden="true" />
      </button>
      <Dialog open={open} onClose={close} title={plus.title} className="mx-auto mt-auto mb-[100px]">
        <PlusChoice icon={CalendarPlusIcon} {...plus.appointment} onSelect={thenClose(() => newAppointment())} />
        <PlusChoice icon={CheckSquareIcon} {...plus.task} onSelect={thenClose(newTask)} />
        <PlusChoice icon={UserPlusIcon} {...plus.patient} onSelect={thenClose(openNewPatient)} />
        <PlusChoice icon={BarbellIcon} {...plus.workout} href={ownerSections.log.href} onSelect={close} />
      </Dialog>
    </>
  );
};

export { PlusMenu };
