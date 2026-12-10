import { Document, Page, Text, View } from '@react-pdf/renderer';
import type { PdfTable } from '../../services/pdfViewModels/types';
import { printable } from '../../utils/pdfFormat';
import { DataTable } from '../components/DataTable';
import { DocumentHeader } from '../components/DocumentHeader';
import { PageFooter } from '../components/PageFooter';
import { Section } from '../components/Section';
import { COLORS, page, px } from '../theme';
import type { Branding } from '../types';

// A table with this many rows still fits whole on one landscape sheet, even with two-line column names.
const ROWS_PER_SHEET = 22;
// Room above a table that continues on the next sheet. The header band cancels it on the first one.
const TOP_MARGIN = px(28);

type TrackingHistoryProps = {
  patientName: string;
  tables: PdfTable[];
  notice?: string | undefined;
  branding: Branding;
  generatedOn: string;
};

const TrackingHistoryDocument = ({ patientName, tables, notice, branding, generatedOn }: TrackingHistoryProps) => (
  <Document title="Seguimiento">
    <Page size="LETTER" orientation="landscape" style={{ ...page, paddingTop: TOP_MARGIN }}>
      <View style={{ marginTop: -TOP_MARGIN }}>
        <DocumentHeader branding={branding} title={printable(patientName)} subtitle="Historial de seguimiento" />
      </View>
      {notice ? <Text style={{ paddingHorizontal: px(48), marginTop: px(16), color: COLORS.muted }}>{notice}</Text> : null}
      {tables.length === 0 ? (
        <Section title="Mediciones">
          <Text>Todavía no hay mediciones registradas.</Text>
        </Section>
      ) : (
        tables.map((table, index) => {
          const continuation = index > 0;
          const fits = table.rows.length <= ROWS_PER_SHEET;
          return (
            <Section
              key={index}
              title={continuation ? 'Mediciones (continuación)' : 'Mediciones'}
              keepTogether={continuation && fits}
              startOnNewSheet={continuation && !fits}
            >
              <DataTable table={table} />
            </Section>
          );
        })
      )}
      <PageFooter generatedOn={generatedOn} />
    </Page>
  </Document>
);

export { TrackingHistoryDocument };
