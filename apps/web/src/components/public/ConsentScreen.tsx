'use client';

import { CheckCircleIcon } from '@/components/icons/glyphs/CheckCircleIcon';
import { LinkBreakIcon } from '@/components/icons/glyphs/LinkBreakIcon';
import { useState } from 'react';
import { LoadError } from '@/components/patients/LoadError';
import { messages } from '@/lib/messages/es-MX';
import { ConsentForm } from './ConsentForm';
import { ConsentOutcome } from './ConsentOutcome';
import { NoticeSkeleton } from './NoticeSkeleton';
import { NoticeText } from './NoticeText';
import { usePublicNotice } from './usePublicNotice';

const text = messages.publicPages;

const ConsentScreen = ({ token }: { token: string }) => {
  const path = `/public/consent/${encodeURIComponent(token)}`;
  const { state, reload } = usePublicNotice(path);
  const [outcome, setOutcome] = useState<'accepted' | 'invalid' | null>(null);

  if (outcome === 'accepted') {
    return <ConsentOutcome icon={CheckCircleIcon} title={text.thanksTitle} text={text.thanks} />;
  }
  if (outcome === 'invalid' || state.status === 'missing') {
    return <ConsentOutcome icon={LinkBreakIcon} title={text.invalidTitle} text={text.invalid} />;
  }
  if (state.status === 'loading') return <NoticeSkeleton />;
  if (state.status === 'error') return <LoadError message={state.message} onRetry={reload} />;

  return (
    <>
      <NoticeText {...state.view} />
      <ConsentForm
        path={path}
        noticeVersion={state.view.notice.version}
        onAccepted={() => setOutcome('accepted')}
        onInvalid={() => setOutcome('invalid')}
        onReload={reload}
      />
    </>
  );
};

export { ConsentScreen };
