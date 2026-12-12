'use client';

import { LoadError } from '@/components/patients/LoadError';
import { privacyNoticeApi } from '@/lib/api/privacyNotice';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { PanelLoading } from './PanelLoading';

const text = messages.settings.notice;

/** The text of the current notice, read when it is opened. */
const NoticeText = () => {
  const { data, error, retry } = useResource('notice-text', privacyNoticeApi.current);
  if (data) {
    return (
      <div tabIndex={0} className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-control border border-border bg-raised p-3 text-[0.9375rem]">
        {data.notice.text}
      </div>
    );
  }
  return error ? <LoadError message={text.viewFailed} onRetry={retry} /> : <PanelLoading label={text.loading} />;
};

export { NoticeText };
