'use client';

import { useState } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { InlineError } from '@/components/ui/InlineError';
import { messages } from '@/lib/messages/es-MX';
import { ComparisonTable } from './ComparisonTable';

const text = messages.tracking.compare;

// Starts with the whole path: the oldest record against the newest.
const CompareDates = ({ patientId, dates }: { patientId: string; dates: string[] }) => {
  const newest = dates[0] ?? '';
  const oldest = dates.at(-1) ?? '';
  const [from, setFrom] = useState(oldest);
  const [to, setTo] = useState(newest);
  const hasRecord = (day: string) => dates.includes(day);
  const shared = { min: oldest, max: newest, isAllowed: hasRecord, compact: true };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <DatePicker label={text.from} value={from} onChange={setFrom} {...shared} />
        <DatePicker label={text.to} value={to} onChange={setTo} {...shared} />
      </div>
      {from === to ? <InlineError>{text.same}</InlineError> : <ComparisonTable patientId={patientId} from={from} to={to} />}
    </div>
  );
};

export { CompareDates };
