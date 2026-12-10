import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';

const BackToLogin = () => (
  <Link href="/entrar" className={buttonClasses('ghost', 'w-full')}>
    {messages.auth.back}
  </Link>
);

export { BackToLogin };
