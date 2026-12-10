'use client';

import { Button } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { ErrorScreen } from './ErrorScreen';

const { errorTitle, errorText, retry: retryText } = messages.errorPages;

type RouteErrorProps = { retry: () => void; heading?: 'h1' | 'h2' };

// The error itself is never shown: it is not written for the user.
const RouteError = ({ retry, heading = 'h1' }: RouteErrorProps) => (
  <ErrorScreen title={errorTitle} text={errorText} heading={heading}>
    <Button onClick={retry}>{retryText}</Button>
  </ErrorScreen>
);

export { RouteError };
export type { RouteErrorProps };
