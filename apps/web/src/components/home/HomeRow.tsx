import type { ReactNode } from 'react';

type HomeRowProps = {
  title: string;
  detail: string;
  /** A chip or an amount. */
  aside: ReactNode;
  onClick: () => void;
};

// The whole line opens the record.
const HomeRow = ({ title, detail, aside, onClick }: HomeRowProps) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-control py-3 text-left hover:bg-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[0.8125rem] text-muted">{detail}</span>
      </span>
      {aside}
    </button>
  </li>
);

export { HomeRow };
