import Link from 'next/link';
import type { Section } from './sections';

type DockLinkProps = {
  section: Section;
  current: boolean;
  /** Writes the name next to the current icon. Without it every item keeps the same width. */
  showLabel?: boolean;
};

const base =
  'flex h-[50px] min-w-12 items-center justify-center gap-2 rounded-full text-sm font-bold max-[420px]:min-w-11 max-[420px]:text-[0.8125rem]';
const selected = 'bg-brand-soft text-ink inset-ring-[1.5px] inset-ring-brand-strong';
const labelled =
  'px-[18px] max-[420px]:px-2.5 max-[379px]:flex-col max-[379px]:gap-0 max-[379px]:px-1.5 max-[379px]:text-[0.6875rem] max-[379px]:leading-tight';

// A hidden name is still there for screen readers.
const DockLink = ({ section, current, showLabel = false }: DockLinkProps) => {
  const { href, label, icon: IconComponent } = section;
  const visibleLabel = showLabel && current;

  return (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`${base} ${current ? selected : 'text-muted hover:text-ink'} ${visibleLabel ? labelled : ''}`}
    >
      <IconComponent weight="bold" size={22} aria-hidden="true" />
      <span className={visibleLabel ? 'whitespace-nowrap' : 'sr-only'}>{label}</span>
    </Link>
  );
};

export { DockLink };
