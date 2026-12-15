import type { PortalMeasurements } from '@app/shared';
import { formatCalendarDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { formatDiff, formatValue } from '@/lib/tracking/format';
import { METRICS } from '@/lib/tracking/metrics';
import { DataList } from './DataList';

const text = messages.summary;

const MeasurementsCard = ({ measurements }: { measurements: PortalMeasurements }) => {
  const { firstDate, latestDate } = measurements;
  // The order of the record, not the one the API happens to answer in.
  const rows = METRICS.flatMap((metric) => {
    const entry = measurements.metrics[metric.key];
    if (!entry) return [];
    return [
      {
        label: metric.label,
        value: (
          <>
            {formatValue(metric, entry.value)}
            {metric.unit && <small className="ml-1 text-[0.8125rem] font-normal text-muted">{metric.unit}</small>}
            {entry.change !== null && <small className="ml-2 text-[0.8125rem] font-normal text-muted">{formatDiff(metric, entry.change)}</small>}
          </>
        ),
      },
    ];
  });
  const hasChange = firstDate !== null && latestDate !== null && firstDate !== latestDate;

  return (
    <section className="flex flex-col gap-3 rounded-panel bg-surface p-[18px]">
      <div>
        <h2 className="font-display text-lg font-semibold">{text.nutrition}</h2>
        {latestDate && (
          <p className="text-[0.8125rem] text-muted">
            {hasChange ? text.nutritionSince(formatCalendarDayMonth(latestDate), formatCalendarDayMonth(firstDate)) : text.nutritionFirst(formatCalendarDayMonth(latestDate))}
          </p>
        )}
      </div>
      {rows.length ? <DataList rows={rows} /> : <p className="text-muted">{text.noMeasurements}</p>}
    </section>
  );
};

export { MeasurementsCard };
