import { Document, Page } from '@react-pdf/renderer';
import type { RecordView } from '../../services/pdfViewModels/recordSections';
import { printable } from '../../utils/pdfFormat';
import { DataTable } from '../components/DataTable';
import { DocumentHeader } from '../components/DocumentHeader';
import { KeyValueList } from '../components/KeyValueList';
import { PageFooter } from '../components/PageFooter';
import { Section } from '../components/Section';
import { page } from '../theme';
import type { Branding } from '../types';

type PatientRecordProps = { view: RecordView; branding: Branding; generatedOn: string };

const PatientRecordDocument = ({ view, branding, generatedOn }: PatientRecordProps) => (
  <Document title="Expediente">
    <Page size="LETTER" style={page}>
      <DocumentHeader branding={branding} title={printable(view.patientName)} subtitle="Expediente" />
      {view.sections.map((section) => (
        <Section key={section.title} title={section.title}>
          <KeyValueList fields={section.fields} />
        </Section>
      ))}
      {view.plans ? (
        <Section title="Planes">
          <DataTable table={view.plans} />
        </Section>
      ) : null}
      <PageFooter generatedOn={generatedOn} />
    </Page>
  </Document>
);

export { PatientRecordDocument };
