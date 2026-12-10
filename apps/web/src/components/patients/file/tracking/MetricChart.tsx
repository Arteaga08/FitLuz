'use client';

import type { SeriesPoint } from '@app/shared';
import { formatCalendarDay, formatCompactDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { chartGeometry } from '@/lib/tracking/chartGeometry';
import { formatValue } from '@/lib/tracking/format';
import type { Metric } from '@/lib/tracking/metrics';
import { useElementWidth } from './useElementWidth';

const HEIGHT = 176;

// Drawn at the real width of the screen, so the numbers keep their size on a phone.
const MetricChart = ({ metric, series }: { metric: Metric; series: SeriesPoint[] }) => {
  const [box, width] = useElementWidth<HTMLDivElement>(600);
  const { points, guides } = chartGeometry(series, { width, height: HEIGHT });
  const written = (value: number) => `${formatValue(metric, value)}${metric.unit ? ` ${metric.unit}` : ''}`;
  const first = series[0]!;
  const last = series.at(-1)!;

  return (
    <div ref={box}>
      <svg
        role="img"
        aria-label={messages.tracking.chart.summary(
          metric.label,
          written(first.value),
          formatCalendarDay(first.date),
          written(last.value),
          formatCalendarDay(last.date),
        )}
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className="block"
      >
        {guides.map((y) => (
          <line key={y} x1={0} x2={width} y1={y} y2={y} className="stroke-border" />
        ))}
        <polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-brand"
        />
        {points.map((point) => (
          <g key={point.date}>
            <circle cx={point.x} cy={point.y} r={points.length > 20 ? 3 : 5} className="fill-brand">
              <title>{`${formatCalendarDay(point.date)}: ${written(point.value)}`}</title>
            </circle>
            {point.showValue && (
              <text x={point.x} y={point.y - 10} textAnchor="middle" className="fill-ink text-[0.8125rem] font-semibold">
                {formatValue(metric, point.value)}
              </text>
            )}
            {point.showDate && (
              <text x={point.x} y={HEIGHT - 4} textAnchor="middle" className="fill-muted text-xs">
                {formatCompactDayMonth(point.date)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};

export { MetricChart };
