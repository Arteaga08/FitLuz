import { Text, View } from '@react-pdf/renderer';
import { display, px, textOn } from '../theme';
import type { Branding } from '../types';
import { LogoMark } from './LogoMark';

// Top band of the calendar pages. The negative margin cancels the page padding that continuation sheets need.
const SectionBand = ({ branding, title, subtitle }: { branding: Branding; title: string; subtitle: string }) => (
  <View
    style={{
      marginTop: -px(24),
      marginBottom: px(22),
      backgroundColor: branding.color,
      color: textOn(branding.color),
      paddingVertical: px(18),
      paddingHorizontal: px(36),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}
  >
    <View style={{ flex: 1 }}>
      <Text style={{ ...display(34), marginBottom: px(4) }}>{title}</Text>
      <Text>{subtitle}</Text>
    </View>
    <LogoMark logo={branding.logo} height={30} />
  </View>
);

export { SectionBand };
