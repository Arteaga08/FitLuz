'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RouteError } from '@/components/errors/RouteError';
import { OwnerShellSkeleton } from '@/components/shell/OwnerShellSkeleton';
import { ApiError, refreshSession } from '@/lib/api/client';

// Shown by the owner layout when the access cookie is missing or expired.
const RestoreSession = () => {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [failedAttempt, setFailedAttempt] = useState<number | null>(null);
  const failed = failedAttempt === attempt;

  useEffect(() => {
    refreshSession().then(
      () => router.refresh(),
      (error: unknown) => {
        // Only a 401 means the session is over. A server or network failure is not a reason to sign out.
        if (error instanceof ApiError && error.status === 401) router.replace('/entrar');
        else setFailedAttempt(attempt);
      },
    );
  }, [attempt, router]);

  if (!failed) return <OwnerShellSkeleton />;

  return (
    <main id="content" className="mx-auto w-full max-w-[460px] px-4 pt-16">
      <RouteError retry={() => setAttempt(attempt + 1)} />
    </main>
  );
};

export { RestoreSession };
