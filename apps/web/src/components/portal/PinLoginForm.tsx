'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { PinField } from './PinField';
import { pinError } from './validatePin';

const access = messages.patient.access;

// What is wrong with the PIN or the access. 403: this phone is not recognized or the access ended.
// 423: too many attempts. In both only a new link helps.
const rejection = (status: number, message: string): string => {
  if (status === 401) return message;
  if (status === 403) return access.askForLink;
  return status === 423 ? access.login.locked : '';
};

const PinLoginForm = () => {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  // A server or network failure: it says nothing about the PIN, so the field is not marked.
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = pinError(pin);
    setError(invalid);
    setFailure('');
    if (invalid) return;
    setSending(true);
    try {
      await api.post('/portal/login', { pin });
      router.replace('/mi-libreta');
    } catch (caught) {
      const rejected = caught instanceof ApiError ? rejection(caught.status, caught.message) : '';
      if (rejected) setError(rejected);
      else setFailure(toErrorMessage(caught));
      setSending(false);
    }
  };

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
