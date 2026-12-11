'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { fieldLabel } from '@/components/ui/fieldClasses';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { TimeSelect } from '@/components/ui/TimeSelect';
import { formWhen, newTaskBody, taskChanges } from '@/lib/agenda/eventForm';
import { calendarApi } from '@/lib/api/calendar';
import { messages } from '@/lib/messages/es-MX';
import { FormShell, type FormProps } from './FormShell';
import { PatientPicker } from './PatientPicker';
import { scheduleLimits } from './scheduleLimits';
import { useLabelChoice } from './useLabelChoice';

const text = messages.agenda.form;
const TITLE_MAX = 120;

// New, or an edit when it gets the stored task.
const TaskForm = ({ event, ...form }: FormProps & { event?: CalendarEventDto }) => {
  const { min, max } = scheduleLimits();
  const before = event ? formWhen(event) : { day: min, time: '' };
  const [title, setTitle] = useState(event?.title ?? '');
  const [patient, setPatient] = useState<{ id: string | null; typed: string }>({ id: null, typed: '' });
  // Optional, but a name typed and never picked must not be lost without a word.
  const unpicked = !patient.id && patient.typed.trim() !== '';
  const [day, setDay] = useState(before.day);
  const [time, setTime] = useState(before.time);
  const [tried, setTried] = useState(false);
  const label = useLabelChoice('task', event?.labelId);

  const errors = {
    title: tried && !title.trim() ? text.writeTitle : undefined,
    label: (tried && !label.value ? text.pickLabel : undefined) ?? label.loadError,
    patient: tried && unpicked ? text.pickPatient : undefined,
  };

  const prepare = () => {
    setTried(true);
    if (!title.trim() || !label.value || unpicked) return null;
    const fields = { title, labelId: label.value, day, time };
    if (!event) return () => calendarApi.create(newTaskBody({ ...fields, patientId: patient.id }));
    const changes = taskChanges(event, fields);
    return Object.keys(changes).length > 0 ? () => calendarApi.update(event.id, changes) : async () => event;
  };

  return (
    <FormShell prepare={prepare} saved={text.taskSaved} {...form}>
      <TextField
        label={text.taskTitle}
        maxLength={TITLE_MAX}
        value={title}
        onChange={(input) => setTitle(input.target.value)}
        error={errors.title}
      />
      {event ? (
        // The patient of a saved task cannot be changed.
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>{text.patient}</span>
          <span className="flex min-h-11 items-center text-muted">{event.patientName ?? text.noPatient}</span>
        </div>
      ) : (
        <PatientPicker label={text.optionalPatient} onChange={(id, typed) => setPatient({ id, typed })} error={errors.patient} />
      )}
      <Select label={text.label} value={label.value} onChange={label.onChange} options={label.options} error={errors.label} />
      <DatePicker label={text.day} value={day} onChange={setDay} min={min} max={max} />
      <TimeSelect label={text.time} value={time} onChange={setTime} allowAllDay />
    </FormShell>
  );
};

export { TaskForm };
