import { Text, View } from '@react-pdf/renderer';
import { COLORS, px } from '../theme';

const PageFooter = ({ generatedOn, inset = 48 }: { generatedOn: string; inset?: number }) => (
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
    <Text>Generado el {generatedOn}</Text>
    <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
);

export { PageFooter };
