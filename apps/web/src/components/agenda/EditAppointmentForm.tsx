'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { appointmentChanges, centsToPesos, pesosToCents } from '@/lib/agenda/eventForm';
import { calendarApi } from '@/lib/api/calendar';
import { messages } from '@/lib/messages/es-MX';
import { FormShell, type FormProps } from './FormShell';
import { useLabelChoice } from './useLabelChoice';

const text = messages.agenda.form;

// Patient and time are not here: the time moves with "Reagendar".
const EditAppointmentForm = ({ event, ...form }: FormProps & { event: CalendarEventDto }) => {
  const [fee, setFee] = useState(centsToPesos(event.feeCents ?? 0));
  const [tried, setTried] = useState(false);
  const label = useLabelChoice('appointment', event.labelId);
  const paid = event.paymentStatus === 'paid';

  const prepare = () => {
    setTried(true);
    if (pesosToCents(fee) === null) return null;
    const changes = appointmentChanges(event, { labelId: label.value, fee });
    return Object.keys(changes).length > 0 ? () => calendarApi.update(event.id, changes) : async () => event;
  };

  return (
    <FormShell prepare={prepare} saved={text.appointmentSaved} {...form}>
      <Select label={text.label} value={label.value} onChange={label.onChange} options={label.options} error={label.loadError} />
      <TextField
        label={text.fee}
        inputMode="decimal"
        disabled={paid}
        value={fee}
        onChange={(input) => setFee(input.target.value)}
        error={tried && pesosToCents(fee) === null ? text.badFee : undefined}
      />
      {paid && <p className="text-[0.8125rem] text-muted sm:col-span-2">{text.paidNote}</p>}
    </FormShell>
  );
};

export { EditAppointmentForm };
