import { Text, View } from '@react-pdf/renderer';
import type { DietCalendar } from '../../services/pdfViewModels/planSections';
import { fitWord } from '../textFit';
import { COLORS, bold, display, px } from '../theme';

const LABEL_WIDTH = px(92);
// "Postentrenamiento" must not run over Monday.
const LABEL_BOX = { width: 86, size: 18, minSize: 10.5, charWidth: 0.46 };

const Label = ({ name }: { name: string }) => {
  const { size, split } = fitWord(name, LABEL_BOX);
  return (
    <Text hyphenationCallback={split} style={{ ...display(size), width: LABEL_WIDTH, paddingTop: px(8), paddingRight: px(6) }}>
      {name}
    </Text>
  );
};

const Row = ({ row }: { row: DietCalendar['rows'][number] }) => (
  <View wrap={false} style={{ flexDirection: 'row', minHeight: px(row.minHeight), borderBottomWidth: 0.75, borderBottomColor: COLORS.rule }}>
    <Label name={row.name} />
    {row.cells.map((cell, index) => (
      <View
        key={index}
        style={{
          flex: 1,
          paddingVertical: px(8),
          paddingHorizontal: px(7),
          borderLeftWidth: 0.75,
          borderLeftColor: COLORS.rule,
          // Weekend columns.
          ...(index >= 5 ? { backgroundColor: COLORS.tint } : {}),
        }}
      >
        {cell.items.map((item, position) => (
          <Text key={position} style={{ marginBottom: px(5) }}>
            {item}
          </Text>
        ))}
        {cell.notes ? <Text style={{ color: COLORS.muted }}>{cell.notes}</Text> : null}
      </View>
    ))}
  </View>
);

const DietSection = ({ diet }: { diet: DietCalendar }) => (
  <View style={{ paddingHorizontal: px(36), fontSize: px(diet.fontSize) }}>
    {diet.rows.length > 0 ? (
      <View>
        <View fixed style={{ flexDirection: 'row', backgroundColor: COLORS.ink, color: COLORS.white }}>
          <View style={{ width: LABEL_WIDTH }} />
          {diet.days.map((day) => (
            <Text key={day} style={{ ...display(17, 600), flex: 1, paddingVertical: px(6), paddingHorizontal: px(7) }}>
              {day}
            </Text>
          ))}
        </View>
        {diet.rows.map((row, index) => (
          <Row key={index} row={row} />
        ))}
      </View>
    ) : null}
    {diet.notes ? (
      <View style={{ flexDirection: 'row', marginTop: px(14), fontSize: px(13) }}>
        <Text style={{ ...bold, marginRight: px(12) }}>Indicaciones</Text>
        <Text style={{ flex: 1 }}>{diet.notes}</Text>
      </View>
    ) : null}
  </View>
);

export { DietSection };
