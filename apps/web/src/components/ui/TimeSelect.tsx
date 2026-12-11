'use client';

import { timeOptions } from '@/lib/agenda/eventForm';
import { messages } from '@/lib/messages/es-MX';
import { Select } from './Select';

// The empty value of a Select means "nothing picked", so "all day" travels under its own word.
const ALL_DAY = 'all-day';

type TimeSelectProps = {
  label: string;
  /** HH:mm, or empty for the whole day. */
  value: string;
  onChange: (value: string) => void;
  allowAllDay?: boolean;
};

const TimeSelect = ({ label, value, onChange, allowAllDay = false }: TimeSelectProps) => (
  <Select
    label={label}
    value={value || ALL_DAY}
    onChange={(next) => onChange(next === ALL_DAY ? '' : next)}
    options={[
      ...(allowAllDay ? [{ value: ALL_DAY, label: messages.agenda.allDay }] : []),
      ...timeOptions(value).map((time) => ({ value: time, label: time })),
    ]}
  />
);

export { TimeSelect };
