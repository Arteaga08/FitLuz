import Link from 'next/link';
import { ErrorScreen } from '@/components/errors/ErrorScreen';
import { buttonClasses } from '@/components/ui/Button';
import { messages } from '@/lib/messages/es-MX';

const { askForLink, create } = messages.patient.access;

// The same screen for a wrong, expired or used link. Reopening a used one is common, hence the way in.
const InvalidInvitation = () => (
  // It replaces the form, so it is announced.
  <div role="alert">
    <ErrorScreen title={create.invalidTitle} text={askForLink}>
      <Link href="/mi-libreta/entrar" className={buttonClasses('secondary')}>
        {create.haveOne}
      </Link>
    </ErrorScreen>
  </div>
);

export { InvalidInvitation };
