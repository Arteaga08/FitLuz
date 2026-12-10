import type { Metadata } from 'next';
import { AuthTitle } from '@/components/auth/AuthTitle';
import { SetupTwoFactor } from '@/components/auth/SetupTwoFactor';
import { messages } from '@/lib/messages/es-MX';

const { title, text } = messages.auth.setup;
const metadata: Metadata = { title };

const SetupPage = () => (
  <>
    <AuthTitle title={title} text={text} />
    <SetupTwoFactor />
  </>
);

export { metadata };
export default SetupPage;
