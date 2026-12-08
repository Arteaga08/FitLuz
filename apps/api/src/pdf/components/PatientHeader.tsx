import { Text, View } from '@react-pdf/renderer';
import type { PdfField } from '../../services/pdfViewModels/types';
import { fitName } from '../textFit';
import { COLORS, bold, display, px, textOn } from '../theme';
import type { Branding } from '../types';
import { LogoMark } from './LogoMark';

type PatientHeaderProps = { branding: Branding; patientName: string; planTitle: string; range: string; facts: PdfField[] };

const PatientHeader = ({ branding, patientName, planTitle, range, facts }: PatientHeaderProps) => (
  <View>
    <View
      style={{
        backgroundColor: branding.color,
        color: textOn(branding.color),
        paddingTop: px(32),
        paddingBottom: px(28),
        paddingHorizontal: px(48),
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
      }}
    >
      <View style={{ width: '58%' }}>
        <LogoMark logo={branding.logo} height={36} />
        <Text style={{ ...display(fitName(patientName)), marginTop: px(14) }}>{patientName}</Text>
      </View>
      <View style={{ width: '38%', alignItems: 'flex-end', textAlign: 'right' }}>
        <Text style={display(22, 600)}>{planTitle}</Text>
        <Text>{range}</Text>
        {branding.clinicName ? <Text style={bold}>{branding.clinicName}</Text> : null}
      </View>
    </View>
    <View
      style={{
        flexDirection: 'row',
        marginHorizontal: px(48),
        paddingVertical: px(18),
        borderBottomWidth: 0.75,
        borderBottomColor: COLORS.rule,
      }}
    >
      {facts.map((fact) => (
        <View key={fact.label} style={{ flex: 1 }}>
          <Text style={{ color: COLORS.muted }}>{fact.label}</Text>
          <Text style={display(22, 600)}>{fact.value}</Text>
        </View>
      ))}
    </View>
  </View>
);

export { PatientHeader };
