import { Text, View } from '@react-pdf/renderer';
import { display, px, textOn } from '../theme';
import type { Branding } from '../types';
import { LogoMark } from './LogoMark';

// Header of the practitioner's own documents (record and history).
const DocumentHeader = ({ branding, title, subtitle }: { branding: Branding; title: string; subtitle: string }) => (
  <View
    style={{
      backgroundColor: branding.color,
      color: textOn(branding.color),
      paddingVertical: px(24),
      paddingHorizontal: px(48),
      marginBottom: px(8),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}
  >
    <View style={{ flex: 1 }}>
      <Text style={{ ...display(34), marginBottom: px(4) }}>{title}</Text>
      <Text>{[subtitle, branding.clinicName].filter(Boolean).join(' · ')}</Text>
    </View>
    <LogoMark logo={branding.logo} height={34} />
  </View>
);

export { DocumentHeader };
