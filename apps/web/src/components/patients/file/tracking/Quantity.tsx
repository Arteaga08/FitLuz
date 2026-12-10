import { messages } from '@/lib/messages/es-MX';
import { formatValue } from '@/lib/tracking/format';
import type { Metric } from '@/lib/tracking/metrics';

// A number in a table cell, with its unit small beside it. A dash where there is nothing.
const Quantity = ({ metric, value }: { metric: Metric; value: number | null | undefined }) =>
  value === null || value === undefined ? (
    <span aria-label={messages.tracking.noValue} className="text-muted">
      —
    </span>
  ) : (
    <>
      {formatValue(metric, value)}
      {metric.unit && <small className="ml-0.5 text-[0.6875rem] text-muted">{metric.unit}</small>}
    </>
  );

export { Quantity };
