import { Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { display, px } from '../theme';

type SectionProps = {
  title: string;
  children: ReactNode;
  /** Never cut in two: it moves to the next sheet whole. Only for content shorter than a sheet. */
  keepTogether?: boolean;
  startOnNewSheet?: boolean;
};

const Section = ({ title, children, keepTogether = false, startOnNewSheet = false }: SectionProps) => (
  <View wrap={!keepTogether} break={startOnNewSheet} style={{ paddingHorizontal: px(48), marginTop: px(20) }}>
    <Text style={{ ...display(22), marginBottom: px(8) }} minPresenceAhead={px(60)}>
      {title}
    </Text>
    {children}
  </View>
);

export { Section };
