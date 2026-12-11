'use client';

import { DURATIONS } from '@/lib/agenda/eventForm';
import { messages } from '@/lib/messages/es-MX';
import { Select } from './Select';

const text = messages.agenda.form;
const options = DURATIONS.map((minutes) => ({ value: String(minutes), label: text.minutes(minutes) }));

const DurationSelect = ({ value, onChange }: { value: number; onChange: (value: number) => void }) => (
  <Select label={text.duration} value={String(value)} onChange={(next) => onChange(Number(next))} options={options} />
);

export { DurationSelect };
