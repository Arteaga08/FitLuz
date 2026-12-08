import { Text, View } from '@react-pdf/renderer';
import type { PdfTable } from '../../services/pdfViewModels/types';
import { printable } from '../../utils/pdfFormat';
import { COLORS, bold, px } from '../theme';

const Cells = ({ values }: { values: string[] }) => (
  <>
    {values.map((value, index) => (
      <Text key={index} style={{ flex: 1, paddingVertical: px(5), paddingHorizontal: px(4) }}>
        {printable(value)}
      </Text>
    ))}
  </>
);

// The header row repeats on every sheet the table reaches.
const DataTable = ({ table }: { table: PdfTable }) => (
  <View style={{ fontSize: px(12) }}>
    <View fixed style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: COLORS.ink, color: COLORS.white, ...bold }}>
      <Cells values={table.columns} />
    </View>
    {table.rows.map((row, index) => (
      <View key={index} wrap={false} style={{ flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: COLORS.rule }}>
        <Cells values={row} />
      </View>
    ))}
    {table.footer ? (
      <View wrap={false} style={{ flexDirection: 'row', backgroundColor: COLORS.tint, ...bold }}>
        <Cells values={table.footer} />
      </View>
    ) : null}
  </View>
);

export { DataTable };
