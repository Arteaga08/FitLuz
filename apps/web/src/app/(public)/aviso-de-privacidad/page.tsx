import type { Metadata } from 'next';
import { PrivacyNoticeScreen } from '@/components/public/PrivacyNoticeScreen';
import { messages } from '@/lib/messages/es-MX';

const metadata: Metadata = { title: messages.publicPages.noticeTitle };

const PrivacyNoticePage = () => <PrivacyNoticeScreen />;

export { metadata };
export default PrivacyNoticePage;
