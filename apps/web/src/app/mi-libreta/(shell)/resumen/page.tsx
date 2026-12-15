import type { Metadata } from 'next';
import { SummaryPage } from '@/components/portal/summary/SummaryPage';
import { patientSections } from '@/components/shell/sections';

const metadata: Metadata = { title: patientSections.summary.title };

const Summary = () => <SummaryPage />;

export { metadata };
export default Summary;
