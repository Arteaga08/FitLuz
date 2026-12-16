'use client';

import type { CalendarEventDto } from '@app/shared';
import { ArrowCounterClockwiseIcon } from '@/components/icons/glyphs/ArrowCounterClockwiseIcon';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { EventChips } from './EventChips';

const text = messages.agenda.task;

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
  const done = event.status === 'done';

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
      <EventChips event={event} labels={byId} />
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
