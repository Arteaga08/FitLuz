import { WarningCircleIcon } from '@/components/icons/glyphs/WarningCircleIcon';
import type { ReactNode } from 'react';

type ErrorScreenProps = {
  title: string;
  text: string;
  /** h2 where the shell header already has the page title. */
  heading?: 'h1' | 'h2';
  /** What the person can do about it, when there is something. */
  children?: ReactNode;
};

const ErrorScreen = ({ title, text, heading: Heading = 'h1', children }: ErrorScreenProps) => (
  <div className="flex flex-col items-center gap-3 rounded-panel bg-surface px-5 py-12 text-center">
    <WarningCircleIcon weight="bold" size={32} aria-hidden="true" className="text-error" />
    <Heading className="font-display text-2xl leading-[1.15] font-semibold">{title}</Heading>
    <p className="max-w-[40ch] text-muted">{text}</p>
    {children && <div className="mt-2">{children}</div>}
  </div>
);

export { ErrorScreen };
