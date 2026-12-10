'use client';

import { usePathname } from 'next/navigation';
import { DockBar } from './DockBar';
import { DockLink } from './DockLink';
import { PlusMenu } from './PlusMenu';
import { isCurrent, ownerSections, type Section } from './sections';

const { home, patients, calendar, log, library } = ownerSections;

const OwnerDock = () => {
  const pathname = usePathname();
  const side = (sections: Section[]) => (
    // Both sides take the same width (room for three), so the "+" sits in the exact center.
    <div className="flex w-36 items-center justify-evenly max-[420px]:w-[132px] sm:w-56">
      {sections.map((section) => (
        <DockLink key={section.href} section={section} current={isCurrent(pathname, section.href)} />
      ))}
    </div>
  );

  return (
    <DockBar>
      {side([home, patients])}
      <PlusMenu />
      {side([calendar, log, library])}
    </DockBar>
  );
};

export { OwnerDock };
