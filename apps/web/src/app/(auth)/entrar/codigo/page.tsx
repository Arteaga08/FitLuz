import type { Metadata } from 'next';
import { AuthTitle } from '@/components/auth/AuthTitle';
import { CodeForm } from '@/components/auth/CodeForm';
import { messages } from '@/lib/messages/es-MX';

const { title, text, submit, submitting } = messages.auth.code;
const metadata: Metadata = { title };

const CodePage = () => (
  <>
    <AuthTitle title={title} text={text} />
    <CodeForm endpoint="/auth/2fa/verify" submitText={submit} submittingText={submitting} />
  </>
);

export { metadata };
export default CodePage;
