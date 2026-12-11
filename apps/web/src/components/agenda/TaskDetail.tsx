'use client';

import type { CalendarEventDto } from '@app/shared';
import { ArrowCounterClockwiseIcon, CheckIcon, PencilSimpleIcon } from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { looks, tagStyle } from './eventLook';

const text = messages.agenda.task;
const chip = 'inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold';

type TaskDetailProps = {
  event: CalendarEventDto;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
};

const TaskDetail = ({ event, onChanged, onEdit }: TaskDetailProps) => {
  const notify = useToast();
  const labels = useResource('calendar-labels', calendarApi.labels);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useDialogLock(busy);

  const byId = new Map((labels.data ?? []).map((label) => [label.id, label]));
  const label = byId.get(event.labelId);
  const done = event.status === 'done';
  const StatusIcon = looks[event.status].icon;

  const toggle = async () => {
    setError('');
    setBusy(true);
    try {
      const updated = await calendarApi.setStatus(event.id, done ? 'open' : 'done');
      notify(done ? text.reopened : text.done);
      onChanged(updated);
    } catch (failure) {
      setError(toErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap gap-1.5">
        {label && (
          <span className={chip}>
            <span aria-hidden="true" style={tagStyle(event, byId)} className="size-2.5 rounded-full bg-(--tag)" />
            {label.name}
          </span>
        )}
        <span className={chip}>
          <StatusIcon weight="bold" size={14} aria-hidden="true" />
          {messages.agenda.status[event.status]}
        </span>
      </div>
      {event.patientName && <p className="text-[0.8125rem] text-muted">{text.patient(event.patientName)}</p>}

      <Button variant={done ? 'secondary' : 'primary'} loading={busy} loadingText={text.saving} onClick={toggle} className="w-full">
        {done ? (
          <ArrowCounterClockwiseIcon weight="bold" size={18} aria-hidden="true" />
        ) : (
          <CheckIcon weight="bold" size={18} aria-hidden="true" />
        )}
        {done ? text.reopen : text.markDone}
      </Button>
      {error && <InlineError>{error}</InlineError>}

      <div className="border-t border-border pt-2">
        <Button variant="ghost" disabled={busy} onClick={() => onEdit(event)} className="!h-auto min-h-[60px] w-full flex-col !gap-1">
          <PencilSimpleIcon weight="bold" size={20} aria-hidden="true" />
          {text.edit}
        </Button>
      </div>
    </div>
  );
};

export { TaskDetail };
