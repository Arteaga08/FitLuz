import type { ReactNode } from 'react';
import { OwnerDock } from '@/components/shell/OwnerDock';
import { OwnerHeader } from '@/components/shell/OwnerHeader';

const OwnerLayout = ({ children }: { children: ReactNode }) => (
  <>
    <OwnerHeader />
    <main id="content" className="mx-auto w-full max-w-[1200px] px-6 pt-4 pb-32">
      {children}
    </main>
    <OwnerDock />
  </>
);

export default OwnerLayout;
