'use client';

import type { PortalMeDto } from '@app/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ErrorScreen } from '@/components/errors/ErrorScreen';
import { RouteError } from '@/components/errors/RouteError';
import { api, ApiError } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';

const { endedTitle, askForLink } = messages.patient.access;

type Status = 'checking' | 'allowed' | 'ended' | 'failed';

// The patient cookies only travel to the portal routes, so the pages cannot see them: the check is here.
// The page starts while the check runs, so its data is not asked for afterwards. It shows nothing the patient may
// not see: the API checks the access again on every one of those requests.
const PatientGuard = ({ children, dock }: { children: ReactNode; dock: ReactNode }) => {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; status: Status } | null>(null);
  const status: Status = result?.attempt === attempt ? result.status : 'checking';

  useEffect(() => {
    // A 401 is retried once with the refresh cookie by the client.
    api.get<PortalMeDto>('/portal/me').then(
      () => setResult({ attempt, status: 'allowed' }),
      (error: unknown) => {
        const code = error instanceof ApiError ? error.status : null;
        if (code === 401) router.replace('/mi-libreta/entrar');
        // A server or network failure says nothing about the access.
        else setResult({ attempt, status: code === 403 ? 'ended' : 'failed' });
      },
    );
  }, [attempt, router]);

  const content = () => {
    if (status === 'ended') return <ErrorScreen title={endedTitle} text={askForLink} />;
    if (status === 'failed') return <RouteError retry={() => setAttempt(attempt + 1)} />;
    return children;
  };

  return (
    <>
      <main id="content" className="pt-4 pb-32">
        {content()}
      </main>
      {/* Without access there is nowhere to go, so no dock. */}
      {(status === 'checking' || status === 'allowed') && dock}
    </>
  );
};

export { PatientGuard };
