import type { ReactNode } from 'react';
import { PatientGuard } from '@/components/portal/PatientGuard';
import { Logo } from '@/components/shell/Logo';
import { PatientDock } from '@/components/shell/PatientDock';

const PatientLayout = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto w-full max-w-[460px] px-4">
    <header className="flex items-center pt-[18px] pb-2">
      <Logo />
    </header>
    <PatientGuard dock={<PatientDock />}>{children}</PatientGuard>
  </div>
);

export default PatientLayout;
