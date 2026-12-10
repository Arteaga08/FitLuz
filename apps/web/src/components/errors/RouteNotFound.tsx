import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';
import { ErrorScreen } from './ErrorScreen';

const { notFoundTitle, notFoundText, home } = messages.errorPages;

const RouteNotFound = ({ href, heading = 'h1' }: { href: string; heading?: 'h1' | 'h2' }) => (
  <ErrorScreen title={notFoundTitle} text={notFoundText} heading={heading}>
    <Link href={href} className={buttonClasses('primary')}>
      {home}
    </Link>
  </ErrorScreen>
);

export { RouteNotFound };
