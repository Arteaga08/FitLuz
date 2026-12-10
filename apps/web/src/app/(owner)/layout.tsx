import { Suspense, type ReactNode } from 'react';
import { OwnerShell } from '@/components/shell/OwnerShell';
import { OwnerShellSkeleton } from '@/components/shell/OwnerShellSkeleton';

// The session is awaited inside Suspense: a loading.tsx would not cover the layout's own wait.
const OwnerLayout = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<OwnerShellSkeleton />}>
    <OwnerShell>{children}</OwnerShell>
  </Suspense>
);

export default OwnerLayout;
