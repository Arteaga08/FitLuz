import type { ReactNode } from 'react';

type DataListProps = { rows: { label: string; value: ReactNode }[] };

const DataList = ({ rows }: DataListProps) => (
  <dl className="divide-y divide-border">
    {rows.map((row) => (
      <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
        <dt className="text-muted">{row.label}</dt>
        <dd className="text-right font-semibold tabular-nums">{row.value}</dd>
      </div>
    ))}
  </dl>
);

export { DataList };
