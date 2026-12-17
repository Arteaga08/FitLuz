import type { Metadata } from 'next';
import { InvitationAccess } from '@/components/portal/InvitationAccess';
import { messages } from '@/lib/messages/es-MX';

const metadata: Metadata = { title: messages.patient.access.link.title };

const InvitationPage = async ({ params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  return <InvitationAccess token={token} />;
};

export { metadata };
export default InvitationPage;
