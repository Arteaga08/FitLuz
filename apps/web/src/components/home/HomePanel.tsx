import { useId, type ReactNode } from 'react';

type HomePanelProps = {
  title: string;
  /** At the right of the title: a count or a total. */
  aside?: ReactNode;
  /** Said instead of the list when there is nothing. */
  empty?: string | false;
  children?: ReactNode;
};

const HomePanel = ({ title, aside, empty, children }: HomePanelProps) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-panel bg-surface p-5">
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h2 id={id} className="text-lg leading-[1.15] font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {empty ? <p className="py-2.5 text-muted">{empty}</p> : <ul className="divide-y divide-border">{children}</ul>}
    </section>
  );
};

export { HomePanel };
