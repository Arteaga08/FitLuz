'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthTitle } from '@/components/auth/AuthTitle';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { InvalidInvitation } from './InvalidInvitation';
import { PinField } from './PinField';
import { pinError } from './validatePin';

const access = messages.patient.access;
const text = access.create;

const CreatePinForm = ({ token }: { token: string }) => {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState({ pin: '', confirmation: '' });
  const [failure, setFailure] = useState('');
  const [linkRejected, setLinkRejected] = useState(false);
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = pinError(pin);
    const mismatch = !invalid && pin !== confirmation ? text.mismatch : '';
    setErrors({ pin: invalid, confirmation: mismatch });
    setFailure('');
    if (invalid || mismatch) return;
    setSending(true);
    try {
      await api.post(`/portal/invitations/${encodeURIComponent(token)}/accept`, { pin });
      router.replace('/mi-libreta');
    } catch (caught) {
      const status = caught instanceof ApiError ? caught.status : null;
      if (status === 404) {
        setLinkRejected(true);
        return;
      }
      // 400 is a PIN that is too easy to guess; the link is still good.
      if (status === 400) setErrors({ pin: text.weak, confirmation: '' });
      else setFailure(toErrorMessage(caught));
      setSending(false);
    }
  };

  if (linkRejected) return <InvalidInvitation />;

  return (
    <>
      <AuthTitle title={text.title} text={text.text} />
      <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <PinField label={access.pin} name="pin" value={pin} onValueChange={setPin} error={errors.pin} />
        <PinField
          label={text.confirm}
          name="confirmation"
          value={confirmation}
          onValueChange={setConfirmation}
          error={errors.confirmation}
        />
        {failure && <InlineError>{failure}</InlineError>}
        <Button type="submit" loading={sending} loadingText={text.submitting}>
          {text.submit}
        </Button>
      </form>
    </>
  );
};

export { CreatePinForm };
