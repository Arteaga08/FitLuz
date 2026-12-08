import { Document, Page, Text } from '@react-pdf/renderer';
import type { PdfTable } from '../../services/pdfViewModels/types';
import { printable } from '../../utils/pdfFormat';
import { DataTable } from '../components/DataTable';
import { DocumentHeader } from '../components/DocumentHeader';
import { PageFooter } from '../components/PageFooter';
import { Section } from '../components/Section';
import { COLORS, page, px } from '../theme';
import type { Branding } from '../types';

type TrackingHistoryProps = {
  patientName: string;
  tables: PdfTable[];
  notice?: string | undefined;
  branding: Branding;
  generatedOn: string;
};

const TrackingHistoryDocument = ({ patientName, tables, notice, branding, generatedOn }: TrackingHistoryProps) => (
  <Document title="Seguimiento">
    <Page size="LETTER" orientation="landscape" style={page}>
      <DocumentHeader branding={branding} title={printable(patientName)} subtitle="Historial de seguimiento" />
      {notice ? <Text style={{ paddingHorizontal: px(48), marginTop: px(16), color: COLORS.muted }}>{notice}</Text> : null}
      {tables.length === 0 ? (
        <Section title="Mediciones">
          <Text>Todavía no hay mediciones registradas.</Text>
        </Section>
      ) : (
        tables.map((table, index) => (
          <Section key={index} title={index === 0 ? 'Mediciones' : 'Mediciones (continuación)'}>
            <DataTable table={table} />
          </Section>
        ))
      )}
      <PageFooter generatedOn={generatedOn} />
    </Page>
  </Document>
);

export { TrackingHistoryDocument };
