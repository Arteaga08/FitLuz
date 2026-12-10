'use client';

import { useEffect, useRef, useState } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { Skeleton } from '@/components/ui/Skeleton';
import { api, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { BackToLogin } from './BackToLogin';
import { CodeForm } from './CodeForm';
import { QrCode } from './QrCode';

const text = messages.auth.setup;

type Setup = { secret: string; otpauthUrl: string };

// Easier to copy by hand in groups of four.
const groupSecret = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

const SetupTwoFactor = () => {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [failure, setFailure] = useState('');
  // Every call replaces the secret, so the request is made once even if the effect runs twice.
  const request = useRef<Promise<Setup> | null>(null);

  useEffect(() => {
    request.current ??= api.post<Setup>('/auth/2fa/setup');
    request.current.then(setSetup, (error) => setFailure(toErrorMessage(error)));
  }, []);

  if (failure) {
    return (
      <div className="flex flex-col gap-4">
        <InlineError>{failure}</InlineError>
        <BackToLogin />
      </div>
    );
  }

  if (!setup) {
    return (
      <div role="status" className="flex flex-col items-center gap-3">
        <span className="sr-only">{text.loading}</span>
        <Skeleton className="size-52" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <QrCode value={setup.otpauthUrl} />
      <div className="rounded-panel bg-surface p-4 text-center">
        <p className="mb-1 text-[0.8125rem] text-muted">{text.manual}</p>
        <p className="font-semibold tracking-wider break-words select-all">{groupSecret(setup.secret)}</p>
      </div>
      <CodeForm endpoint="/auth/2fa/enable" submitText={text.submit} submittingText={text.submitting} />
    </div>
  );
};

export { SetupTwoFactor };
