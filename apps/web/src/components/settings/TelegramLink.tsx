'use client';

import { ProhibitIcon } from '@/components/icons/glyphs/ProhibitIcon';
import { TelegramLogoIcon } from '@/components/icons/glyphs/TelegramLogoIcon';
import type { TelegramLinkDto, TelegramStatusDto } from '@app/shared';
import { useState } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InlineError } from '@/components/ui/InlineError';
import { useToast } from '@/components/ui/ToastProvider';
import { toErrorMessage } from '@/lib/api/client';
import { telegramApi } from '@/lib/api/telegram';
import { formatPublishedDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { telegramView } from '@/lib/settings/telegramOptions';

const text = messages.settings.telegram;

type TelegramLinkProps = { status: TelegramStatusDto; onChanged: () => void };

// Not set up, not linked, or linked: each one says what she can do next.
const TelegramLink = ({ status, onChanged }: TelegramLinkProps) => {
  const notify = useToast();
  const view = telegramView(status);
  const [link, setLink] = useState<TelegramLinkDto | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const start = async () => {
    setError('');
    setBusy(true);
    try {
      setLink(await telegramApi.createLink());
    } catch (failure) {
      setError(toErrorMessage(failure) || text.linkFailed);
    }
    setBusy(false);
  };

  const check = async () => {
    setError('');
    setBusy(true);
    try {
      const now = await telegramApi.status();
      if (now.linked) {
        setLink(null);
        onChanged();
      } else {
        setError(text.notYet);
      }
    } catch (failure) {
      setError(toErrorMessage(failure));
    }
    setBusy(false);
  };

  const unlink = async () => {
    setError('');
    setBusy(true);
    try {
      await telegramApi.unlink();
      setAsking(false);
      notify(text.unlinked);
      onChanged();
    } catch (failure) {
      setError(toErrorMessage(failure) || text.unlinkFailed);
    }
    setBusy(false);
  };

  if (view === 'off') {
    return (
      <div className="flex flex-col items-start gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-semibold text-muted">
          <ProhibitIcon weight="bold" size={14} aria-hidden="true" />
          {text.off}
        </span>
        <p className="text-[0.8125rem] text-muted">{text.offHint}</p>
      </div>
    );
  }

  if (view === 'linked') {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Chip tone="ok">{status.linkedAt ? text.linked(formatPublishedDay(status.linkedAt)) : text.linkedNoDate}</Chip>
          <span className="flex-1" />
          <Button variant="danger" onClick={() => setAsking(true)}>
            {text.unlink}
          </Button>
        </div>
        <ConfirmDialog
          open={asking}
          title={text.unlinkTitle}
          text={text.unlinkText}
          confirm={text.unlink}
          busyText={text.unlinking}
          busy={busy}
          error={error}
          variant="danger"
          onConfirm={() => void unlink()}
          onClose={() => {
            setAsking(false);
            setError('');
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p>{link ? text.linkSteps : text.intro}</p>
      <div className="flex flex-wrap gap-2">
        {link ? (
          <>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary')}>
              <TelegramLogoIcon weight="bold" size={18} aria-hidden="true" />
              {text.open}
            </a>
            <Button variant="secondary" loading={busy} loadingText={text.checking} onClick={() => void check()}>
              {text.done}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => void start()}>
              {text.newLink}
            </Button>
          </>
        ) : (
          <Button loading={busy} loadingText={text.linking} onClick={() => void start()}>
            <TelegramLogoIcon weight="bold" size={18} aria-hidden="true" />
            {text.link}
          </Button>
        )}
      </div>
      {error && <InlineError>{error}</InlineError>}
    </div>
  );
};

export { TelegramLink };
