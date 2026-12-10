import Link from 'next/link';
import type { Section } from './sections';

type DockLinkProps = { section: Section; current: boolean };

const base = 'flex h-[50px] min-w-12 items-center justify-center rounded-full max-[420px]:min-w-11';
const selected = 'bg-brand-soft text-ink inset-ring-[1.5px] inset-ring-brand-strong';

// Icons only. The name is still there for screen readers.
const DockLink = ({ section, current }: DockLinkProps) => {
  const { href, label, icon: IconComponent } = section;

  return (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`${base} ${current ? selected : 'text-muted hover:text-ink'}`}
    >
      <IconComponent weight="bold" size={22} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </Link>
  );
};

export { DockLink };
