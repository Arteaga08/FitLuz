'use client';

import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';
import { privacyNoticeApi } from '@/lib/api/privacyNotice';
import { useResource } from '@/lib/api/useResource';
import { formatPublishedDay } from '@/lib/dates/format';
import { messages } from '@/lib/messages/es-MX';
import { NoticeText } from './NoticeText';
import { NoticeWriter } from './NoticeWriter';
import { PanelLoading } from './PanelLoading';

const text = messages.settings.notice;

// What she writes starts from the current text: a new version is usually a small correction.
type NoticeStartProps = { hasNotice: boolean; nextVersion: number; onPublished: () => void; onCancel: () => void };

const NoticeStart = ({ hasNotice, nextVersion, onPublished, onCancel }: NoticeStartProps) => {
  const current = useResource('notice-text', privacyNoticeApi.current);
  if (!current.data && !current.error) return <PanelLoading label={text.loading} />;
  // With no published notice a missing text is expected; otherwise she must not start from an empty box by mistake.
  if (!current.data && hasNotice) return <LoadError message={text.viewFailed} onRetry={current.retry} />;
  return <NoticeWriter initialText={current.data?.notice.text ?? ''} nextVersion={nextVersion} onPublished={onPublished} onCancel={onCancel} />;
};

const NoticePanel = () => {
  const notify = useToast();
  const [version, setVersion] = useState(0);
  const [mode, setMode] = useState<'view' | 'write'>('view');
  const [showing, setShowing] = useState(false);
  const { data, error, retry } = useResource('privacy-notices', privacyNoticeApi.list, String(version));

  if (!data) return error ? <LoadError message={error} onRetry={retry} /> : <PanelLoading label={text.loading} />;

  const latest = data[0];
  const nextVersion = (latest?.version ?? 0) + 1;

  if (mode === 'write') {
    return (
      <NoticeStart
        hasNotice={Boolean(latest)}
        nextVersion={nextVersion}
        onCancel={() => setMode('view')}
        onPublished={() => {
          setMode('view');
          setShowing(false);
          setVersion((current) => current + 1);
          notify(text.published);
        }}
      />
    );
  }

  return (
    <>
      {latest ? (
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{text.version(latest.version)}</p>
          <p className="text-[0.8125rem] text-muted">{text.publishedOn(formatPublishedDay(latest.publishedAt))}</p>
        </div>
      ) : (
        <p className="text-muted">{text.none}</p>
      )}
      {latest && showing && <NoticeText />}
      <div className="flex flex-wrap justify-end gap-2">
        {latest && (
          <Button variant="secondary" onClick={() => setShowing((current) => !current)}>
            {showing ? text.hide : text.view}
          </Button>
        )}
        <Button onClick={() => setMode('write')}>{latest ? text.publishNew : text.publishFirst}</Button>
      </div>
    </>
  );
};

export { NoticePanel };
