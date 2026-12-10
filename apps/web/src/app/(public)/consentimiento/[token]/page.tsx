import type { Metadata } from 'next';
import { ConsentScreen } from '@/components/public/ConsentScreen';
import { messages } from '@/lib/messages/es-MX';

// The token is part of the address: nothing on this page may send it as a referrer.
const metadata: Metadata = { title: messages.publicPages.noticeTitle, referrer: 'no-referrer' };

const ConsentPage = async ({ params }: PageProps<'/consentimiento/[token]'>) => {
  const { token } = await params;
  return <ConsentScreen token={token} />;
};

export { metadata };
export default ConsentPage;
