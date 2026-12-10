import type { Metric } from './metrics';

const formats = [0, 1].map(
  (decimals) => new Intl.NumberFormat('es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: 2 }),
);

/** "68.4", "1,431". Without the unit, which is written smaller. */
const formatValue = (metric: Metric, value: number) => formats[metric.decimals]!.format(value);

/** "−1.6", "+0.5" or "0". */
const formatDiff = (metric: Metric, diff: number) => {
  if (diff === 0) return '0';
  return `${diff < 0 ? '−' : '+'}${formatValue(metric, Math.abs(diff))}`;
};

export { formatDiff, formatValue };
