import { Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { display, px } from '../theme';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ paddingHorizontal: px(48), marginTop: px(20) }}>
    <Text style={{ ...display(22), marginBottom: px(8) }} minPresenceAhead={px(60)}>
      {title}
    </Text>
    {children}
  </View>
);

export { Section };
