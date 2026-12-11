import { Text, View } from '@react-pdf/renderer';
import { cellWidth } from '../../services/pdfViewModels/dietFit';
import type { DietCalendar } from '../../services/pdfViewModels/planSections';
import { fitWord } from '../textFit';
import { COLORS, bold, display, px } from '../theme';

const DAY_WIDTH = px(92);
// Short or long, whatever a cell says sits in its middle.
const CELL = { flex: 1, paddingVertical: px(8), paddingHorizontal: px(7), justifyContent: 'center', textAlign: 'center' } as const;
const DIVIDER = { borderLeftWidth: 0.75, borderLeftColor: COLORS.rule };

// "Postentrenamiento" must not run over the next column.
const MealTitle = ({ name, columns }: { name: string; columns: number }) => {
  // fitWord measures in theme px, the column width comes in points.
  const { size, split } = fitWord(name, { width: cellWidth(columns) / px(1), size: 17, minSize: 10.5, charWidth: 0.46 });
  return (
    <View style={{ ...CELL, paddingVertical: px(6) }}>
      <Text hyphenationCallback={split} style={display(size, 600)}>
        {name}
      </Text>
    </View>
  );
};

const Row = ({ row }: { row: DietCalendar['rows'][number] }) => (
  <View
    wrap={false}
    style={{
      flexDirection: 'row',
      minHeight: px(row.minHeight),
      borderBottomWidth: 0.75,
      borderBottomColor: COLORS.rule,
      ...(row.weekend ? { backgroundColor: COLORS.tint } : {}),
    }}
  >
    <View style={{ width: DAY_WIDTH, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ ...display(18), textAlign: 'center' }}>{row.name}</Text>
    </View>
    {row.cells.map((cell, index) => (
      <View key={index} style={{ ...CELL, ...DIVIDER }}>
        {cell.items.map((item, position) => (
          <Text key={position} style={{ marginBottom: position < cell.items.length - 1 || cell.notes ? px(5) : 0 }}>
            {item}
          </Text>
        ))}
        {cell.notes ? <Text style={{ color: COLORS.muted }}>{cell.notes}</Text> : null}
      </View>
    ))}
  </View>
);

// Days down the side, meals across the top; the meal titles repeat on every sheet the table reaches.
const DietSection = ({ diet }: { diet: DietCalendar }) => (
  <View style={{ paddingHorizontal: px(36), fontSize: px(diet.fontSize) }}>
    {diet.rows.length > 0 ? (
      <View>
        <View fixed style={{ flexDirection: 'row', backgroundColor: COLORS.ink, color: COLORS.white }}>
          <View style={{ width: DAY_WIDTH }} />
          {diet.meals.map((meal, index) => (
            <MealTitle key={index} name={meal} columns={diet.meals.length} />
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
