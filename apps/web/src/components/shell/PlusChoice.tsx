import type { Icon } from '@/components/icons/IconBase';
import Link from 'next/link';
import { messages } from '@/lib/messages/es-MX';

type PlusChoiceProps = {
  icon: Icon;
  title: string;
  text: string;
  /** Without a destination or an action the choice is not built yet and shows as such. */
  href?: string;
  onSelect?: () => void;
};

const base = 'flex w-full items-center gap-3.5 rounded-control p-3.5 text-left';

const PlusChoice = ({ icon: IconComponent, title, text, href, onSelect }: PlusChoiceProps) => {
  const content = (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong">
        <IconComponent weight="bold" size={24} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[0.8125rem] text-muted">{text}</span>
      </span>
    </>
  );

  if (!href && onSelect) {
    return (
      <button type="button" onClick={onSelect} className={`${base} hover:bg-raised`}>
        {content}
      </button>
    );
  }

  if (!href) {
    return (
      <button type="button" disabled className={base}>
        {content}
        <span className="text-[0.8125rem] font-semibold">{messages.common.soon}</span>
      </button>
    );
  }

  return (
    <Link href={href} onClick={onSelect} className={`${base} hover:bg-raised`}>
      {content}
    </Link>
  );
};

export { PlusChoice };
