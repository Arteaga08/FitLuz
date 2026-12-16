'use client';

import { SignOutIcon } from '@/components/icons/glyphs/SignOutIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { api } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { leaveTo } from '@/lib/navigation/leaveTo';

const { account } = messages.owner;

const SignOutButton = () => {
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const signOut = async () => {
    setSending(true);
    setFailed(false);
    try {
      await api.post('/auth/logout');
      leaveTo('/entrar');
    } catch {
      setFailed(true);
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button variant="secondary" onClick={signOut} loading={sending} loadingText={account.signingOut}>
        {!sending && <SignOutIcon weight="bold" size={18} aria-hidden="true" />}
        {account.signOut}
      </Button>
      {failed && <InlineError>{account.signOutError}</InlineError>}
    </div>
  );
};

export { SignOutButton };
