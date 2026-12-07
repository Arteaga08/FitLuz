import { Text, View } from '@react-pdf/renderer';
import type { PdfField } from '../../services/pdfViewModels/types';
import { printable } from '../../utils/pdfFormat';
import { COLORS, px } from '../theme';

const KeyValueList = ({ fields }: { fields: PdfField[] }) => (
  <View>
    {fields.map((field) => (
      <View key={field.label} style={{ flexDirection: 'row', paddingVertical: px(4), borderBottomWidth: 0.75, borderBottomColor: COLORS.rule }}>
        <Text style={{ width: px(180), color: COLORS.muted }}>{field.label}</Text>
        <Text style={{ flex: 1 }}>{printable(field.value)}</Text>
      </View>
    ))}
  </View>
);

export { KeyValueList };
