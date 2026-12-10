'use client';

import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { measurementsApi } from '@/lib/api/measurements';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { metricOf, METRICS, type MetricKey } from '@/lib/tracking/metrics';
import { LoadError } from '../../LoadError';
import { MetricChart } from './MetricChart';
import { card, cardTitle } from './styles';

const text = messages.tracking.chart;
const options = METRICS.map((metric) => ({ value: metric.key, label: metric.label }));

const MetricChartBlock = ({ patientId, version }: { patientId: string; version: number }) => {
  const [key, setKey] = useState<MetricKey>('weightKg');
  const series = useResource(key, () => measurementsApi.series(patientId, key), String(version));
  const metric = metricOf(key);

  return (
    <section className={card}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className={cardTitle}>{text.title}</h3>
        {/* The label is for screen readers: the chosen measure already says what the list is. */}
        <div className="w-52 [&>div>span]:sr-only">
          <Select label={text.metric} options={options} value={key} onChange={(value) => setKey(value as MetricKey)} />
        </div>
      </div>
      {/* One height for the line, the message and the wait, so choosing a measure moves nothing. */}
      <div className="h-44">
        {series.error && !series.data ? (
          <LoadError message={series.error} onRetry={series.retry} />
        ) : !series.data ? (
          <div aria-busy="true" aria-label={text.loading} className="h-full">
            <Skeleton className="h-full" />
          </div>
        ) : series.data.points.length < 2 ? (
          <p className="grid h-full place-items-center text-center text-muted">{text.tooFew(metric.label)}</p>
        ) : (
          <MetricChart metric={metric} series={series.data.points} />
        )}
      </div>
    </section>
  );
};

export { MetricChartBlock };
