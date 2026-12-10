import type { ReactNode } from 'react';
import { Logo } from '@/components/shell/Logo';

const PublicLayout = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex min-h-dvh w-full max-w-[680px] flex-col px-4 py-8">
    <header className="mb-6 flex">
      <Logo />
    </header>
    <main id="content">{children}</main>
  </div>
);

export default PublicLayout;
