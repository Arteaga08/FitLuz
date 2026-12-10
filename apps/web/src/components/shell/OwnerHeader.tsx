'use client';

import { usePathname } from 'next/navigation';
import { formatDayTitle, formatMonthTitle } from '@/lib/dates/format';
import { useToday } from '@/lib/dates/useToday';
import { messages } from '@/lib/messages/es-MX';
import { AccountButton, type Account } from './AccountButton';
import { useCurrentSubtitle } from './headerSubtitle';
import { Logo } from './Logo';
import { isCurrent, ownerSections } from './sections';

const OwnerHeader = ({ account }: { account: Account }) => {
  const pathname = usePathname();
  const day = useToday(formatDayTitle);
  const month = useToday(formatMonthTitle);
  const fromPage = useCurrentSubtitle();

  const { home, calendar, library } = ownerSections;
  const section = Object.values(ownerSections).find(({ href }) => isCurrent(pathname, href)) ?? home;
  const subtitles: Partial<Record<string, string>> = {
    [home.href]: day,
    [calendar.href]: month,
    [library.href]: messages.owner.librarySubtitle,
  };
  const subtitle = subtitles[section.href] ?? fromPage;

  return (
    <header className="mx-auto flex w-full max-w-[1200px] items-center gap-4 px-6 pt-[18px] pb-2">
      <Logo className="max-[420px]:hidden" />
      <div className="min-w-0 border-l border-border pl-4 max-[420px]:border-0 max-[420px]:pl-0">
        <h1 className="font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{section.title}</h1>
        {subtitle && (
          <p data-testid="section-subtitle" className="text-[0.8125rem] text-muted">
            {subtitle}
          </p>
        )}
      </div>
      <span className="flex-1" />
      <AccountButton account={account} />
    </header>
  );
};

export { OwnerHeader };
