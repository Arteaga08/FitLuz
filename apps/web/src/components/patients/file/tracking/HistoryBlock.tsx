'use client';

import type { MeasurementDto } from '@app/shared';
import { CaretLeftIcon } from '@/components/icons/glyphs/CaretLeftIcon';
import { CaretRightIcon } from '@/components/icons/glyphs/CaretRightIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatCalendarDay, formatCompactDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { historyWindow } from '@/lib/tracking/history';
import { MeasureTable } from './MeasureTable';
import { Quantity } from './Quantity';
import { card, cardTitle } from './styles';
import { useColumnsPerPage } from './useColumnsPerPage';

type HistoryBlockProps = {
  /** Newest first. */
  records: MeasurementDto[];
  onEdit: (record: MeasurementDto) => void;
  onCompare: () => void;
};

const text = messages.tracking.history;
const { compare } = messages.tracking;

const HistoryBlock = ({ records, onEdit, onCompare }: HistoryBlockProps) => {
  const [offset, setOffset] = useState(0);
  const size = useColumnsPerPage();
  const page = historyWindow(records, offset, size);
  const canCompare = records.length > 1;

  const columns = page.items.map((record) => ({
    key: record.id,
    header: (
      // The date is the way to correct that day.
      <button
        type="button"
        aria-label={text.edit(formatCalendarDay(record.date))}
        onClick={() => onEdit(record)}
        className="ml-auto flex min-h-11 flex-col items-end justify-center rounded-control px-1 hover:bg-border"
      >
        <span className="text-brand-strong underline underline-offset-4">{formatCompactDayMonth(record.date)}</span>
        <span className="text-[0.6875rem] font-normal text-muted">{record.date.slice(0, 4)}</span>
      </button>
    ),
    cell: (metric: Parameters<typeof Quantity>[0]['metric']) => <Quantity metric={metric} value={record[metric.key]} />,
  }));

  return (
    <section className={card}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className={cardTitle}>{text.title}</h3>
        <Button variant="secondary" disabled={!canCompare} onClick={onCompare}>
          {compare.open}
        </Button>
      </div>
      {!canCompare && <p className="text-right text-[0.8125rem] text-muted">{compare.needsTwo}</p>}
      {records.length > size && (
        <div className="flex justify-between">
          <Button variant="ghost" disabled={page.older === null} onClick={() => setOffset(page.older ?? 0)}>
            <CaretLeftIcon weight="bold" size={16} aria-hidden="true" />
            {text.older}
          </Button>
          <Button variant="ghost" disabled={page.newer === null} onClick={() => setOffset(page.newer ?? 0)}>
            {text.newer}
            <CaretRightIcon weight="bold" size={16} aria-hidden="true" />
          </Button>
        </div>
      )}
      <MeasureTable columns={columns} slots={size} />
    </section>
  );
};

export { HistoryBlock };
