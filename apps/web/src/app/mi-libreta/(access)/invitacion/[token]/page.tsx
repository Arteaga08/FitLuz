import type { Metadata } from 'next';
import { CreatePinForm } from '@/components/portal/CreatePinForm';
import { messages } from '@/lib/messages/es-MX';

const metadata: Metadata = { title: messages.patient.access.create.title };

const InvitationPage = async ({ params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params;
  return <CreatePinForm token={token} />;
};

export { metadata };
export default InvitationPage;
