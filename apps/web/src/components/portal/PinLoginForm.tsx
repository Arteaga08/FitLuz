'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { InvalidInvitation } from './InvalidInvitation';
import { PinField } from './PinField';
import { pinError } from './validatePin';

const access = messages.patient.access;

// What is wrong with the PIN or the access. A 403 with no code of these (the origin check) says nothing about either.
const rejection = ({ status, code, message }: ApiError): string => {
  if (status === 401) return message;
  if (code === 'portal_device_unknown') return access.deviceUnknown;
  if (code === 'portal_access_ended') return access.askForLink;
  return status === 423 ? access.login.locked : '';
};

/** `path` is the personal link's own login; without it the browser has to be a recognized one. */
const PinLoginForm = ({ path = '/portal/login' }: { path?: string }) => {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  // A server or network failure: it says nothing about the PIN, so the field is not marked.
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);
  const [linkRejected, setLinkRejected] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = pinError(pin);
    setError(invalid);
    setFailure('');
    if (invalid) return;
    setSending(true);
    try {
      await api.post(path, { pin });
      router.replace('/mi-libreta');
    } catch (caught) {
      // Only the link's login answers 404: the link died while the PIN was being typed.
      if (caught instanceof ApiError && caught.status === 404) {
        setLinkRejected(true);
        return;
      }
      const rejected = caught instanceof ApiError ? rejection(caught) : '';
      if (rejected) setError(rejected);
      else setFailure(toErrorMessage(caught));
      setSending(false);
    }
  };

  if (linkRejected) return <InvalidInvitation />;

  return (
    // method="post": a submit before the page is ready must never put the PIN in the address.
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      <PinField label={access.pin} name="pin" value={pin} onValueChange={setPin} error={error} />
      {failure && <InlineError>{failure}</InlineError>}
      <Button type="submit" loading={sending} loadingText={access.login.submitting}>
        {access.login.submit}
      </Button>
    </form>
  );
};

export { PinLoginForm };
