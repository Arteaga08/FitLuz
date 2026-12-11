import { Text, View } from '@react-pdf/renderer';
import { COLORS, px } from '../theme';

type PageFooterProps = { generatedOn: string; inset?: number; dateOnly?: boolean };

const PageFooter = ({ generatedOn, inset = 48, dateOnly = false }: PageFooterProps) => (
  <View
    fixed
    style={{
      position: 'absolute',
      left: px(inset),
      right: px(inset),
      bottom: px(20),
      flexDirection: 'row',
      justifyContent: 'space-between',
      color: COLORS.muted,
      fontSize: px(11),
    }}
  >
    <Text>{dateOnly ? generatedOn : `Generado el ${generatedOn}`}</Text>
    <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
);

export { PageFooter };
