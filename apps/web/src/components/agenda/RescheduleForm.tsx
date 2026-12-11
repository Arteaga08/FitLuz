'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimeSelect } from '@/components/ui/TimeSelect';
import { formWhen, rescheduleBody } from '@/lib/agenda/eventForm';
import { calendarApi } from '@/lib/api/calendar';
import { messages } from '@/lib/messages/es-MX';
import { FormShell, type FormProps } from './FormShell';
import { scheduleLimits } from './scheduleLimits';

const text = messages.agenda.reschedule;
const fields = messages.agenda.form;

const RescheduleForm = ({ event, ...form }: FormProps & { event: CalendarEventDto }) => {
  const { min, max } = scheduleLimits();
  const before = formWhen(event);
  // A past appointment starts on today: past days cannot be picked.
  const [day, setDay] = useState(before.day < min ? min : before.day);
  const [time, setTime] = useState(before.time);

  const prepare = () => {
    const { startAt, endAt } = rescheduleBody(event, day, time);
    return () => calendarApi.reschedule(event.id, startAt, endAt);
  };

  return (
    <FormShell prepare={prepare} saved={text.saved} submitText={text.save} {...form}>
      <DatePicker label={fields.day} value={day} onChange={setDay} min={min} max={max} />
      <TimeSelect label={fields.time} value={time} onChange={setTime} />
      <p className="text-[0.8125rem] text-muted sm:col-span-2">{text.note}</p>
    </FormShell>
  );
};

export { RescheduleForm };
