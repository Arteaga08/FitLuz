import type { ReactNode } from 'react';
import { messages } from '@/lib/messages/es-MX';

const DockBar = ({ children }: { children: ReactNode }) => (
  <div className="fixed inset-x-0 bottom-[max(18px,env(safe-area-inset-bottom))] z-10 flex justify-center px-2 max-[340px]:px-0.5">
    <nav
      aria-label={messages.common.sections}
      className="flex max-w-full items-center gap-1 rounded-full bg-raised p-[7px] shadow-dialog max-[420px]:gap-0 max-[420px]:p-1.5 max-[340px]:p-1"
    >
      {children}
    </nav>
  </div>
);

export { DockBar };
