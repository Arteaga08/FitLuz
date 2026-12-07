import { Text, View } from '@react-pdf/renderer';
import type { ProgressRow, ProgressView } from '../../services/pdfViewModels/progressSummary';
import { COLORS, bold, display, px } from '../theme';

const BEFORE = { width: px(150), paddingRight: px(24), textAlign: 'right' } as const;
const NOW = { width: px(170), paddingRight: px(24), textAlign: 'right' } as const;
const CHANGE = { width: px(120), textAlign: 'right' } as const;
const CENTERED = { justifyContent: 'center' } as const;

// With no earlier consultation there is nothing to compare: only the current column is drawn.
const Row = ({ row, compare }: { row: ProgressRow; compare: boolean }) => (
  <View wrap={false} style={{ flexDirection: 'row', height: px(80), borderBottomWidth: 0.75, borderBottomColor: COLORS.rule }}>
    <View style={{ ...CENTERED, flex: 1 }}>
      <Text style={{ ...bold, fontSize: px(16) }}>
        {row.label} <Text style={{ fontWeight: 400, color: COLORS.muted }}>({row.unit})</Text>
      </Text>
    </View>
    {compare ? (
      <View style={{ ...CENTERED, width: BEFORE.width, paddingRight: BEFORE.paddingRight }}>
        <Text style={{ ...display(28, 600), color: COLORS.muted, textAlign: 'right' }}>{row.before ?? '—'}</Text>
      </View>
    ) : null}
    <View style={{ ...CENTERED, width: NOW.width, paddingRight: NOW.paddingRight, backgroundColor: COLORS.tint }}>
      <Text style={{ ...display(40), textAlign: 'right' }}>{row.now}</Text>
    </View>
    {compare ? (
      <View style={{ ...CENTERED, width: CHANGE.width }}>
        <Text style={{ ...display(22), textAlign: 'right' }}>{row.change ?? '—'}</Text>
      </View>
    ) : null}
  </View>
);

const ProgressSection = ({ progress }: { progress: ProgressView | null }) => (
  <View style={{ paddingTop: px(32), paddingHorizontal: px(48) }}>
    <Text style={{ ...display(30), marginBottom: px(16) }}>Tu progreso</Text>
    {progress ? (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: COLORS.ink, ...bold }}>
          <Text style={{ flex: 1, paddingBottom: px(8) }}>Medida</Text>
          {progress.previous ? (
            <Text style={{ ...BEFORE, paddingBottom: px(8), color: COLORS.muted }}>Anterior · {progress.previous.shortDate}</Text>
          ) : null}
          <Text style={{ ...NOW, paddingVertical: px(8), backgroundColor: COLORS.ink, color: COLORS.white }}>
            Actual · {progress.current.shortDate}
          </Text>
          {progress.previous ? <Text style={{ ...CHANGE, paddingBottom: px(8) }}>Cambio</Text> : null}
        </View>
        {progress.rows.map((row) => (
          <Row key={row.label} row={row} compare={progress.previous !== null} />
        ))}
      </View>
    ) : (
      <Text style={{ color: COLORS.muted }}>Todavía no hay mediciones registradas.</Text>
    )}
  </View>
);

export { ProgressSection };
