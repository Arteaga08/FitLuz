'use client';

import type { AuthNextStep } from '@app/shared';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { api, ApiError, toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { isValidLogin } from './validateLogin';

const text = messages.auth.login;
const nextPaths: Record<AuthNextStep, string> = { verify: '/entrar/codigo', setup: '/entrar/configurar' };

const LoginForm = () => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Wrong or missing data gets one message for both fields: it never says which one was wrong.
  const [rejected, setRejected] = useState(false);
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);

  const errorId = useId();
  const invalid = rejected ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFailure('');
    setRejected(false);
    if (!isValidLogin(email, password)) {
      setRejected(true);
      event.currentTarget.querySelector<HTMLInputElement>('[name="email"]')?.focus();
      return;
    }

    setSending(true);
    try {
      const { next } = await api.post<{ next: AuthNextStep }>('/auth/login', { email: email.trim(), password });
      // The button stays busy until the next screen replaces this one.
      router.push(nextPaths[next]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setRejected(true);
      else setFailure(toErrorMessage(error));
      setSending(false);
    }
  };

  return (
    // method="post": a submit before the page is ready must never put the password in the address.
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        label={text.email}
        name="email"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        {...invalid}
      />
      <TextField
        label={text.password}
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        {...invalid}
      />
      {rejected && <InlineError id={errorId}>{text.invalid}</InlineError>}
      {failure && <InlineError>{failure}</InlineError>}
      <Button type="submit" loading={sending} loadingText={text.submitting}>
        {text.submit}
      </Button>
    </form>
  );
};

export { LoginForm };
