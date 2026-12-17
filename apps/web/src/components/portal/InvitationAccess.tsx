'use client';

import type { PortalLinkStepDto } from '@app/shared';
import { useEffect, useState } from 'react';
import { AuthTitle } from '@/components/auth/AuthTitle';
import { ErrorScreen } from '@/components/errors/ErrorScreen';
import { RouteError } from '@/components/errors/RouteError';
import { Skeleton } from '@/components/ui/Skeleton';
import { api, ApiError } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { CreatePinForm } from './CreatePinForm';
import { InvalidInvitation } from './InvalidInvitation';
import { PinLoginForm } from './PinLoginForm';

const access = messages.patient.access;
const text = access.link;

type Step = 'loading' | PortalLinkStepDto['step'] | 'invalid' | 'locked' | 'failed';

const failedStep = (error: unknown): Step => {
  const status = error instanceof ApiError ? error.status : null;
  if (status === 404) return 'invalid';
  return status === 423 ? 'locked' : 'failed';
};

// The personal link: it says who the patient is, and the API says whether the PIN is created or asked for.
const InvitationAccess = ({ token }: { token: string }) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; step: Step } | null>(null);
  const step: Step = result?.attempt === attempt ? result.step : 'loading';
  const path = `/portal/invitations/${encodeURIComponent(token)}`;

  useEffect(() => {
    api.get<PortalLinkStepDto>(path).then(
      (data) => setResult({ attempt, step: data.step }),
      (error: unknown) => setResult({ attempt, step: failedStep(error) }),
    );
  }, [attempt, path]);

  if (step === 'create') return <CreatePinForm token={token} />;
  if (step === 'invalid') return <InvalidInvitation />;
  if (step === 'failed') return <RouteError retry={() => setAttempt(attempt + 1)} />;
  if (step === 'locked') {
    return (
      <div role="alert">
        <ErrorScreen title={text.lockedTitle} text={access.login.locked} />
      </div>
    );
  }
  if (step === 'pin') {
    return (
      <>
        <AuthTitle title={access.login.title} text={text.pinText} />
        <PinLoginForm path={`${path}/login`} />
      </>
    );
  }
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{text.loading}</span>
      <Skeleton className="h-10" />
      <Skeleton className="h-14" />
    </div>
  );
};

export { InvitationAccess };
