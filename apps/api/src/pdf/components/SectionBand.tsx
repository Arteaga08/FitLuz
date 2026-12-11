import { Text, View } from '@react-pdf/renderer';
import { display, px, textOn } from '../theme';
import type { Branding } from '../types';
import { LogoMark } from './LogoMark';

// Top band of the calendar pages. The negative margin cancels the page padding that continuation sheets need.
type SectionBandProps = { branding: Branding; title: string; subtitle: string; compact?: boolean };

const SectionBand = ({ branding, title, subtitle, compact = false }: SectionBandProps) => (
  <View
    style={{
      marginTop: -px(24),
      marginBottom: px(compact ? 12 : 22),
      backgroundColor: branding.color,
      color: textOn(branding.color),
      paddingVertical: px(compact ? 10 : 18),
      paddingHorizontal: px(36),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}
  >
    <View style={{ flex: 1 }}>
      <Text style={{ ...display(compact ? 26 : 34), marginBottom: px(compact ? 2 : 4) }}>{title}</Text>
      <Text>{subtitle}</Text>
    </View>
    <LogoMark logo={branding.logo} height={compact ? 26 : 30} />
  </View>
);

export { SectionBand };
