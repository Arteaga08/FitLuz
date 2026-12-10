import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import { messages } from '@/lib/messages/es-MX';

const { title } = messages.auth.login;
const metadata: Metadata = { title };

const LoginPage = () => (
  <>
    {/* Not drawn, but screen readers still need to know which page this is. */}
    <h1 className="sr-only">{title}</h1>
    <LoginForm />
  </>
);

export { metadata };
export default LoginPage;
