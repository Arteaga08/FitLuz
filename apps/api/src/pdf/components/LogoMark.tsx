import { Image, View } from '@react-pdf/renderer';
import type { Logo } from '../../integrations/logo/fetchLogo';
import { COLORS, px } from '../theme';

// On a white chip so a dark or transparent logo still reads over the practitioner's color.
const LogoMark = ({ logo, height }: { logo: Logo | null; height: number }) =>
  logo ? (
    <View style={{ backgroundColor: COLORS.white, padding: px(6), alignSelf: 'flex-start' }}>
      <Image src={logo} style={{ height: px(height), maxWidth: px(180), objectFit: 'contain' }} />
    </View>
  ) : null;

export { LogoMark };
