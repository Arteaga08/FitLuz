'use client';

import type { CalendarEventDto } from '@app/shared';
import { useState } from 'react';

// What the API answered counts until the day is read again, even if that reading fails.
const useSavedEvent = (listed: CalendarEventDto) => {
  const [saved, setSaved] = useState<{ over: CalendarEventDto; event: CalendarEventDto }>();
  const event = saved?.over === listed ? saved.event : listed;
  const save = (next: CalendarEventDto) => setSaved({ over: listed, event: next });
  return [event, save] as const;
};

export { useSavedEvent };
