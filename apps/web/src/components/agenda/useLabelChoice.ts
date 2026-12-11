'use client';

import { useState } from 'react';
import { calendarApi } from '@/lib/api/calendar';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';

const { form } = messages.agenda;

// Only active labels are offered; the one an event already has stays even if it was archived.
const useLabelChoice = (kind: 'appointment' | 'task', current = '') => {
  const labels = useResource('calendar-labels', calendarApi.labels);
  const [picked, setPicked] = useState(current);
  const offered = (labels.data ?? []).filter((label) => label.active || label.id === current);
  const value = picked || (offered.find((label) => label.name === form.defaultLabels[kind])?.id ?? '');

  return {
    value,
    options: offered.map((label) => ({ value: label.id, label: label.name })),
    onChange: setPicked,
    loadError: labels.error,
  };
};

export { useLabelChoice };
