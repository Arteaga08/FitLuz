'use client';

import type { MeasurementDto, PatientDetail } from '@app/shared';
import { ChartLineUpIcon } from '@/components/icons/glyphs/ChartLineUpIcon';
import { useState } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { measurementsApi } from '@/lib/api/measurements';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { latestAgainstPrevious } from '@/lib/tracking/latest';
import { LoadError } from '../../LoadError';
import { CompareDialog } from './CompareDialog';
import { HistoryBlock } from './HistoryBlock';
import { LatestBlock } from './LatestBlock';
import { MeasurementDialog } from './MeasurementDialog';
import { MetricChartBlock } from './MetricChartBlock';
import { TrackingActions } from './TrackingActions';

const text = messages.tracking;

/** What the form is for: a new record, one that exists, or closed. */
type Editing = MeasurementDto | 'new' | null;

const TrackingTab = ({ patient }: { patient: PatientDetail }) => {
  const [version, setVersion] = useState(0);
  const records = useResource(patient.id, () => measurementsApi.listAll(patient.id), String(version));
  const [editing, setEditing] = useState<Editing>(null);
  const [comparing, setComparing] = useState(false);
  const { data, error } = records;

  if (!data) {
    return error ? (
      <LoadError message={error} onRetry={records.retry} />
    ) : (
      <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
        <Skeleton className="h-11" />
        <Skeleton className="h-40" />
        <Skeleton className="h-60" />
      </div>
    );
  }

  const latest = latestAgainstPrevious(data);

  return (
    <div className="flex flex-col gap-3">
      <TrackingActions patientId={patient.id} hasRecords={Boolean(latest)} onNew={() => setEditing('new')} />
      {/* Saved, but the list could not be read again: say so instead of showing old numbers as current. */}
      {error && <LoadError message={error} onRetry={records.retry} />}
      {latest ? (
        <>
          <LatestBlock latest={latest} />
          <MetricChartBlock patientId={patient.id} version={version} />
          <HistoryBlock records={data} onEdit={setEditing} onCompare={() => setComparing(true)} />
        </>
      ) : (
        <EmptyState
          icon={ChartLineUpIcon}
          text={text.empty}
          action={{ label: messages.common.createFirst, onClick: () => setEditing('new') }}
        />
      )}
      <MeasurementDialog
        patientId={patient.id}
        target={editing}
        onClose={() => setEditing(null)}
        onChanged={() => {
          setEditing(null);
          setVersion((value) => value + 1);
        }}
      />
      <CompareDialog
        open={comparing}
        patientId={patient.id}
        dates={data.map((record) => record.date)}
        onClose={() => setComparing(false)}
      />
    </div>
  );
};

export { TrackingTab };
export type { Editing };
