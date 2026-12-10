'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { InlineError } from '@/components/ui/InlineError';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';

type ConsentFormProps = {
  path: string;
  noticeVersion: number;
  onAccepted: () => void;
  onInvalid: () => void;
  onReload: () => void;
};

const text = messages.publicPages;

const ConsentForm = ({ path, noticeVersion, onAccepted, onInvalid, onReload }: ConsentFormProps) => {
  // Express consent: the box is never checked for the patient.
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [changed, setChanged] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!accepted) return;
    setSending(true);
    setFailure('');
    try {
      await api.post(path, { noticeVersion });
      onAccepted();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 404) return onInvalid();
      if (status === 409) setChanged(true);
      else setFailure(toErrorMessage(error));
      setSending(false);
    }
  };

  if (changed) {
    return (
      <div className="mt-4 flex flex-col items-start gap-3">
        <InlineError>{text.changed}</InlineError>
        <Button onClick={onReload}>{text.reload}</Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="mt-4 flex flex-col gap-3">
      <Checkbox checked={accepted} onChange={(event) => setAccepted(event.target.checked)}>
        {text.accept}
      </Checkbox>
      {failure && <InlineError>{failure}</InlineError>}
      <Button type="submit" disabled={!accepted} loading={sending} loadingText={text.submitting}>
        {text.submit}
      </Button>
    </form>
  );
};

export { ConsentForm };
