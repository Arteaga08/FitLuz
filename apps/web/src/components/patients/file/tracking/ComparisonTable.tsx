'use client';

import { Skeleton } from '@/components/ui/Skeleton';
import { measurementsApi } from '@/lib/api/measurements';
import { useResource } from '@/lib/api/useResource';
import { formatCompactDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { formatDiff } from '@/lib/tracking/format';
import type { Metric } from '@/lib/tracking/metrics';
import { LoadError } from '../../LoadError';
import { MeasureTable } from './MeasureTable';
import { Quantity } from './Quantity';

const text = messages.tracking;

const dateHeader = (iso: string) => (
  <span className="flex flex-col">
    {formatCompactDayMonth(iso)}
    <span className="text-[0.6875rem] font-normal text-muted">{iso.slice(0, 4)}</span>
  </span>
);

const ComparisonTable = ({ patientId, from, to }: { patientId: string; from: string; to: string }) => {
  const comparison = useResource(`${from}:${to}`, () => measurementsApi.compare(patientId, from, to));
  const { data, error } = comparison;

  if (error && !data) return <LoadError message={error} onRetry={comparison.retry} />;
  if (!data) {
    return (
      <div aria-busy="true" aria-label={text.compare.loading}>
        {/* As tall as the table, so the box does not jump when it arrives. */}
        <Skeleton className="h-96" />
      </div>
    );
  }

  const row = (metric: Metric) => data.rows.find((item) => item.key === metric.key);

  return (
    <MeasureTable
      columns={[
        { key: 'from', header: dateHeader(from), cell: (metric) => <Quantity metric={metric} value={row(metric)?.fromValue} /> },
        { key: 'to', header: dateHeader(to), cell: (metric) => <Quantity metric={metric} value={row(metric)?.toValue} /> },
        {
          key: 'change',
          header: text.change,
          cell: (metric) => {
            const diff = row(metric)?.diff;
            return diff === null || diff === undefined ? (
              <span aria-label={text.noValue} className="text-muted">
                —
              </span>
            ) : (
              <span className="font-semibold">{formatDiff(metric, diff)}</span>
            );
          },
        },
      ]}
    />
  );
};

export { ComparisonTable };
