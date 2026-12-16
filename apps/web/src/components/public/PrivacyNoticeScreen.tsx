'use client';

import { FileTextIcon } from '@/components/icons/glyphs/FileTextIcon';
import { LoadError } from '@/components/patients/LoadError';
import { EmptyState } from '@/components/ui/EmptyState';
import { NoticeSkeleton } from './NoticeSkeleton';
import { NoticeText } from './NoticeText';
import { usePublicNotice } from './usePublicNotice';

const PrivacyNoticeScreen = () => {
  const { state, reload } = usePublicNotice('/public/privacy-notice');

  if (state.status === 'loading') return <NoticeSkeleton />;
  if (state.status === 'missing') return <EmptyState icon={FileTextIcon} text={state.message} />;
  if (state.status === 'error') return <LoadError message={state.message} onRetry={reload} />;
  return <NoticeText {...state.view} />;
};

export { PrivacyNoticeScreen };
