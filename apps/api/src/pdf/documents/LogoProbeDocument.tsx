import { Document, Page } from '@react-pdf/renderer';
import type { Logo } from '../../integrations/logo/fetchLogo';
import { LogoMark } from '../components/LogoMark';

// The smallest document with the logo in it: tells whether the image is what breaks a render.
const LogoProbeDocument = ({ logo }: { logo: Logo }) => (
  <Document>
    <Page size="LETTER">
      <LogoMark logo={logo} height={40} />
    </Page>
  </Document>
);

export { LogoProbeDocument };
