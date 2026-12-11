'use client';

import { useState } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { DurationSelect } from '@/components/ui/DurationSelect';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { TimeSelect } from '@/components/ui/TimeSelect';
import { centsToPesos, DEFAULT_MINUTES, newAppointmentBody, pesosToCents } from '@/lib/agenda/eventForm';
import { calendarApi } from '@/lib/api/calendar';
import { settingsApi } from '@/lib/api/settings';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { FormShell, type FormProps } from './FormShell';
import { PatientPicker } from './PatientPicker';
import { scheduleLimits } from './scheduleLimits';
import { useLabelChoice } from './useLabelChoice';

const text = messages.agenda.form;
const USUAL_TIME = '10:00';

type NewAppointmentFormProps = FormProps & {
  day?: string | undefined;
  time?: string | undefined;
  patient?: { id: string; name: string } | undefined;
};

const NewAppointmentForm = ({ day: askedDay, time: askedTime, patient, ...form }: NewAppointmentFormProps) => {
  const { min, max } = scheduleLimits();
  const [patientId, setPatientId] = useState<string | null>(patient?.id ?? null);
  const [day, setDay] = useState(askedDay ?? min);
  const [time, setTime] = useState(askedTime ?? USUAL_TIME);
  const [minutes, setMinutes] = useState<number>(DEFAULT_MINUTES);
  // null: she has not touched it, so the usual fee is shown and the API applies it.
  const [fee, setFee] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const label = useLabelChoice('appointment');
  const settings = useResource('settings', settingsApi.get);
  const shownFee = fee ?? (settings.data ? centsToPesos(settings.data.defaultFeeCents) : '');

  const errors = {
    patient: tried && !patientId ? text.pickPatient : undefined,
    label: (tried && !label.value ? text.pickLabel : undefined) ?? label.loadError,
    fee: (tried && fee !== null && pesosToCents(fee) === null ? text.badFee : undefined) ?? settings.error,
  };

  const prepare = () => {
    setTried(true);
    if (!patientId || !label.value || (fee !== null && pesosToCents(fee) === null)) return null;
    const body = newAppointmentBody({ patientId, labelId: label.value, day, time, minutes, fee });
    return () => calendarApi.create(body);
  };

  return (
    <FormShell prepare={prepare} saved={text.appointmentSaved} {...form}>
      <PatientPicker label={text.patient} initialName={patient?.name} onChange={setPatientId} error={errors.patient} />
      <Select label={text.label} value={label.value} onChange={label.onChange} options={label.options} error={errors.label} />
      <DatePicker label={text.day} value={day} onChange={setDay} min={min} max={max} />
      <TimeSelect label={text.time} value={time} onChange={setTime} />
      <DurationSelect value={minutes} onChange={setMinutes} />
      <TextField
        label={text.fee}
        inputMode="decimal"
        value={shownFee}
        onChange={(event) => setFee(event.target.value)}
        error={errors.fee}
      />
    </FormShell>
  );
};

export { NewAppointmentForm };
