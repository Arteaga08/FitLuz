import type { Metadata } from 'next';
import { PinLoginForm } from '@/components/portal/PinLoginForm';
import { messages } from '@/lib/messages/es-MX';

const { title } = messages.patient.access.login;
const metadata: Metadata = { title };

const PatientLoginPage = () => (
  <>
    {/* Not drawn, but screen readers still need to know which page this is. */}
    <h1 className="sr-only">{title}</h1>
    <PinLoginForm />
  </>
);

export { metadata };
export default PatientLoginPage;
