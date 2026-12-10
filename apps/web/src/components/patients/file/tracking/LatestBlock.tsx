import { formatCalendarDay, formatCalendarDayMonth } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { formatDiff, formatValue } from '@/lib/tracking/format';
import type { Latest } from '@/lib/tracking/latest';
import { card, cardTitle } from './styles';

const text = messages.tracking;

// The year is said only when it matters: records of this year read shorter.
const heading = ({ date, previousDate }: Latest) => {
  const thisYear = String(new Date().getFullYear());
  const recent = [date, previousDate ?? date].every((day) => day.startsWith(thisYear));
  const format = recent ? formatCalendarDayMonth : formatCalendarDay;
  return previousDate ? text.against(format(date), format(previousDate)) : text.firstRecord(format(date));
};

// One measure per line: name, number, unit and change each in their own column, so they all line up.
// On a laptop the nine make three columns of three.
const LatestBlock = ({ latest }: { latest: Latest }) => (
  <section className={card}>
    <h3 className={`${cardTitle} mb-2 text-balance`}>{heading(latest)}</h3>
    <dl className="grid gap-x-8 md:grid-flow-col md:grid-cols-3 md:grid-rows-3">
      {latest.rows.map(({ metric, value, diff }) => (
        <div key={metric.key} className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem_3rem] items-baseline gap-x-1 py-1">
          <dt className="truncate text-muted">{metric.label}</dt>
          <dd className="text-right font-semibold">
            {value === null ? <span aria-label={text.noValue}>—</span> : formatValue(metric, value)}
          </dd>
          <dd className="text-[0.6875rem] text-muted">{value === null ? '' : metric.unit}</dd>
          <dd className="text-right text-[0.8125rem] text-muted">
            {diff === null ? '' : <span title={text.change}>{formatDiff(metric, diff)}</span>}
          </dd>
        </div>
      ))}
    </dl>
  </section>
);

export { LatestBlock };
