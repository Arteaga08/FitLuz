import type { ReactNode } from 'react';
import { messages } from '@/lib/messages/es-MX';
import { METRICS, type Metric } from '@/lib/tracking/metrics';

type Column = { key: string; header: ReactNode; cell: (metric: Metric) => ReactNode };

const cell = 'px-1 py-2 text-right whitespace-nowrap';

// Measures are rows and dates are columns. Fixed widths: the table never scrolls sideways nor shifts while paging.
const MeasureTable = ({ columns, slots = columns.length }: { columns: Column[]; slots?: number }) => {
  const empty = Array.from({ length: Math.max(slots - columns.length, 0) }, (_, index) => index);

  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <thead>
        <tr>
          <th scope="col" className="w-[32%] py-1 text-left align-bottom text-[0.8125rem] font-semibold text-muted sm:w-[28%]">
            {messages.tracking.history.measure}
          </th>
          {columns.map((column) => (
            <th key={column.key} scope="col" className="px-1 py-1 text-right align-bottom text-[0.8125rem] font-semibold">
              {column.header}
            </th>
          ))}
          {empty.map((index) => (
            <td key={index} />
          ))}
        </tr>
      </thead>
      <tbody>
        {METRICS.map((metric) => (
          <tr key={metric.key} className="border-t border-border">
            <th scope="row" className="py-2 pr-1 text-left font-normal text-muted max-sm:text-[0.8125rem]">
              {metric.label}
            </th>
            {columns.map((column) => (
              <td key={column.key} className={cell}>
                {column.cell(metric)}
              </td>
            ))}
            {empty.map((index) => (
              <td key={index} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export { MeasureTable };
export type { Column };
