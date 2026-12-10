'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { CODE_LENGTH, CodeField } from '@/components/ui/CodeField';
import { api, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { BackToLogin } from './BackToLogin';

const text = messages.auth.code;

type CodeFormProps = {
  /** Verify an active second factor, or turn a new one on. */
  endpoint: '/auth/2fa/verify' | '/auth/2fa/enable';
  submitText: string;
  submittingText: string;
};

const CodeForm = ({ endpoint, submitText, submittingText }: CodeFormProps) => {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length < CODE_LENGTH) {
      setError(code ? text.incomplete : text.missing);
      return;
    }
    setError('');
    setSending(true);
    try {
      await api.post(endpoint, { code });
      router.replace('/inicio');
    } catch (failure) {
      setError(toErrorMessage(failure));
      setSending(false);
    }
  };

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      <CodeField label={text.label} name="code" value={code} onValueChange={setCode} error={error} />
      <Button type="submit" loading={sending} loadingText={submittingText}>
        {submitText}
      </Button>
      {/* The attempt lasts five minutes: there is always a way back. */}
      <BackToLogin />
    </form>
  );
};

export { CodeForm };
