'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextArea } from '@/components/ui/TextArea';
import { toErrorMessage } from '@/lib/api/client';
import { privacyNoticeApi } from '@/lib/api/privacyNotice';
import { messages } from '@/lib/messages/es-MX';
import { noticeProblem } from '@/lib/settings/noticeForm';

const text = messages.settings.notice;

type NoticeWriterProps = { initialText: string; nextVersion: number; onPublished: () => void; onCancel: () => void };

const NoticeWriter = ({ initialText, nextVersion, onPublished, onCancel }: NoticeWriterProps) => {
  const [notice, setNotice] = useState(initialText);
  const [problem, setProblem] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const publish = async () => {
    setError('');
    setBusy(true);
    try {
      await privacyNoticeApi.publish(notice.trim());
      setAsking(false);
      onPublished();
    } catch (failure) {
      setError(toErrorMessage(failure) || text.failed);
      setBusy(false);
    }
  };

  return (
    <>
      <TextArea
        label={text.text}
        rows={10}
        value={notice}
        error={problem}
        autoFocus
        onChange={(event) => {
          setNotice(event.target.value);
          setProblem(undefined);
        }}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          {text.cancel}
        </Button>
        <Button
          onClick={() => {
            const found = noticeProblem(notice);
            setProblem(found);
            if (!found) setAsking(true);
          }}
        >
          {text.publish}
        </Button>
      </div>
      <ConfirmDialog
        open={asking}
        title={text.confirmTitle(nextVersion)}
        text={text.confirmText}
        confirm={text.publish}
        busyText={text.publishing}
        busy={busy}
        error={error}
        onConfirm={() => void publish()}
        onClose={() => {
          setAsking(false);
          setError('');
        }}
      />
    </>
  );
};

export { NoticeWriter };
