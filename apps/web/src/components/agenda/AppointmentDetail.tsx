'use client';

import type { CalendarEventDto, EventStatus } from '@app/shared';
import { ArrowCounterClockwiseIcon } from '@/components/icons/glyphs/ArrowCounterClockwiseIcon';
import { CalendarBlankIcon } from '@/components/icons/glyphs/CalendarBlankIcon';
import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import { FolderUserIcon } from '@/components/icons/glyphs/FolderUserIcon';
import { PencilSimpleIcon } from '@/components/icons/glyphs/PencilSimpleIcon';
import { WhatsappLogoIcon } from '@/components/icons/glyphs/WhatsappLogoIcon';
import { useState } from 'react';
import { Button, type ButtonVariant } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useDialogLock } from '@/components/ui/dialogLock';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { appointmentActions, asksPayment, owesPayment, type AppointmentAction } from '@/lib/agenda/appointmentActions';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { EventChips } from './EventChips';
import { eventName, whenText } from './eventLook';
import { PaidPromptDialog } from './PaidPromptDialog';
import { useWhatsappReminder } from './useWhatsappReminder';

const text = messages.agenda.appointment;
const quick = '!h-auto min-h-[60px] flex-col !gap-1';

type AppointmentDetailProps = {
  event: CalendarEventDto;
  onChanged: (event: CalendarEventDto) => void;
  onEdit: (event: CalendarEventDto) => void;
  onReschedule: (event: CalendarEventDto) => void;
  onOpenRecord: (patientId: string) => void;
};

const AppointmentDetail = ({ event, onChanged, onEdit, onReschedule, onOpenRecord }: AppointmentDetailProps) => {
  const notify = useToast();
  const labels = useResource('calendar-labels', calendarApi.labels);
  const whatsapp = useWhatsappReminder(event.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<'paid' | 'cancel' | null>(null);
  useDialogLock(busy !== null);

  const byId = new Map((labels.data ?? []).map((label) => [label.id, label]));

  const send = async (name: string, request: () => Promise<CalendarEventDto>, done: string) => {
    setError('');
    setBusy(name);
    try {
      const updated = await request();
      notify(done);
      setAsking(null);
      onChanged(updated);
    } catch (failure) {
      setError(toErrorMessage(failure));
    } finally {
      setBusy(null);
    }
  };

  const setStatus = (name: string, status: EventStatus, done: string) =>
    send(name, () => calendarApi.setStatus(event.id, status), done);

  const ask = (question: 'paid' | 'cancel') => {
    setError('');
    setAsking(question);
  };

  const buttons: Record<AppointmentAction, { label: string; variant?: ButtonVariant; icon?: typeof CheckIcon; run: () => void }> = {
    confirm: { label: text.confirm, variant: 'primary', icon: CheckIcon, run: () => setStatus('confirm', 'confirmed', text.confirmed) },
    attended: {
      label: text.attended,
      run: () => (asksPayment(event) ? ask('paid') : setStatus('attended', 'attended', text.markedAttended)),
    },
    noShow: { label: text.noShow, run: () => setStatus('noShow', 'no_show', text.markedNoShow) },
    reschedule: { label: text.reschedule, icon: CalendarBlankIcon, run: () => onReschedule(event) },
    cancel: { label: text.cancel, variant: 'danger', run: () => ask('cancel') },
    reconfirm: {
      label: text.reconfirm,
      icon: ArrowCounterClockwiseIcon,
      run: () => setStatus('reconfirm', 'confirmed', text.confirmed),
    },
  };

  return (
    <div className="flex flex-col gap-3.5">
      <EventChips event={event} labels={byId} />

      {/* The main action takes the whole width, the rest share two columns. */}
      <div className="grid grid-cols-2 gap-2">
        {owesPayment(event) && (
          <Button
            loading={busy === 'pay'}
            loadingText={text.saving}
            disabled={busy !== null}
            onClick={() => send('pay', () => calendarApi.setPayment(event.id, 'paid'), messages.agenda.paid.saved)}
            className="col-span-2"
          >
            <CheckIcon weight="bold" size={18} aria-hidden="true" />
            {text.markPaid}
          </Button>
        )}
        {appointmentActions(event, new Date()).map((action) => {
          const { label, variant = 'secondary', icon: ActionIcon, run } = buttons[action];
          return (
            <Button
              key={action}
              variant={variant}
              loading={busy === action}
              loadingText={text.saving}
              disabled={busy !== null}
              onClick={run}
              className={variant === 'primary' ? 'col-span-2' : 'only:col-span-2'}
            >
              {ActionIcon && <ActionIcon weight="bold" size={18} aria-hidden="true" />}
              {label}
            </Button>
          );
        })}
      </div>
      {error && !asking && <InlineError>{error}</InlineError>}

      <div className="grid auto-cols-fr grid-flow-col gap-1 border-t border-border pt-2">
        <Button variant="ghost" disabled={busy !== null} onClick={() => onEdit(event)} className={quick}>
          <PencilSimpleIcon weight="bold" size={20} aria-hidden="true" />
          {text.edit}
        </Button>
        <Button variant="ghost" loading={whatsapp.opening} onClick={whatsapp.open} className={quick}>
          {!whatsapp.opening && <WhatsappLogoIcon weight="bold" size={20} aria-hidden="true" />}
          {text.whatsapp}
        </Button>
        {event.patientId && (
          <Button variant="ghost" disabled={busy !== null} onClick={() => onOpenRecord(event.patientId!)} className={quick}>
            <FolderUserIcon weight="bold" size={20} aria-hidden="true" />
            {text.record}
          </Button>
        )}
      </div>
      {whatsapp.error && <InlineError>{whatsapp.error}</InlineError>}

      {asking === 'paid' && <PaidPromptDialog event={event} onChanged={onChanged} onClose={() => setAsking(null)} />}
      <ConfirmDialog
        open={asking === 'cancel'}
        title={text.cancelTitle}
        text={text.cancelText(eventName(event), whenText(event))}
        confirm={text.cancel}
        dismiss={text.keep}
        busy={busy === 'cancelled'}
        busyText={text.saving}
        error={error}
        variant="danger"
        onConfirm={() => setStatus('cancelled', 'cancelled', text.cancelled)}
        onClose={() => {
          setError('');
          setAsking(null);
        }}
      />
    </div>
  );
};

export { AppointmentDetail };
