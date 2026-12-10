import type { ReactNode } from 'react';
import { Logo } from '@/components/shell/Logo';

const AccessLayout = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-4 py-10">
    <header className="mb-8 flex">
      <Logo />
    </header>
    <main id="content">{children}</main>
  </div>
);

export { AccessLayout };
