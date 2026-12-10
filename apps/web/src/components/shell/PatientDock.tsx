'use client';

import { usePathname } from 'next/navigation';
import { DockBar } from './DockBar';
import { DockLink } from './DockLink';
import { isCurrent, patientSections } from './sections';

const { today, ...others } = patientSections;

const PatientDock = () => {
  const pathname = usePathname();

  return (
    <DockBar>
      {/* "Hoy" is the root of the other patient routes, so it only matches exactly. */}
      <DockLink section={today} current={pathname === today.href} showLabel />
      {Object.values(others).map((section) => (
        <DockLink key={section.href} section={section} current={isCurrent(pathname, section.href)} showLabel />
      ))}
    </DockBar>
  );
};

export { PatientDock };
