import { Text, View } from '@react-pdf/renderer';
import { CELL_SIDES } from '../../services/pdfViewModels/dietFit';
import type { DietCalendar, DietCell } from '../../services/pdfViewModels/planSections';
import { fitWord } from '../textFit';
import { COLORS, bold, display, px } from '../theme';

const DAY_WIDTH = px(75);
const SIDE = px(6);
const DIVIDER = { borderLeftWidth: 0.75, borderLeftColor: COLORS.rule };

// "Postentrenamiento" must not run over the next column.
const MealTitle = ({ name, width }: { name: string; width: number }) => {
  // fitWord measures in theme px, the column width comes in points.
  const { size, split } = fitWord(name, { width: (width - CELL_SIDES) / px(1), size: 15, minSize: 10, charWidth: 0.46 });
  return (
    <View style={{ width, paddingVertical: px(5), paddingHorizontal: SIDE, justifyContent: 'center' }}>
      <Text hyphenationCallback={split} style={{ ...display(size, 600), textAlign: 'center' }}>
        {name}
      </Text>
    </View>
  );
};

// The dish in bold, then its foods, one per line.
const Meal = ({ cell, width }: { cell: DietCell; width: number }) => (
  <View style={{ ...DIVIDER, width, paddingVertical: px(5), paddingHorizontal: SIDE }}>
    {cell.dish ? <Text style={bold}>{cell.dish}</Text> : null}
    {cell.items.map((item, position) => (
      <Text key={position} style={{ marginTop: position > 0 || cell.dish ? 1 : 0 }}>
        {item}
      </Text>
    ))}
    {cell.notes ? <Text style={{ color: COLORS.muted, marginTop: 1 }}>{cell.notes}</Text> : null}
  </View>
);

const Row = ({ row, widths }: { row: DietCalendar['rows'][number]; widths: number[] }) => (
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
      <Text style={{ ...display(15), textAlign: 'center' }}>{row.name}</Text>
    </View>
    {row.cells.map((cell, index) => (
      <Meal key={index} cell={cell} width={widths[index] as number} />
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
            <MealTitle key={index} name={meal} width={diet.widths[index] as number} />
          ))}
        </View>
        {diet.rows.map((row, index) => (
          <Row key={index} row={row} widths={diet.widths} />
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
