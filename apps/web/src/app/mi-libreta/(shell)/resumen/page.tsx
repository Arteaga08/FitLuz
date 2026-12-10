import type { Metadata } from 'next';
import { patientSections } from '@/components/shell/sections';
import { SectionPage } from '@/components/shell/SectionPage';

const metadata: Metadata = { title: patientSections.summary.title };

const SummaryPage = () => <SectionPage section={patientSections.summary} />;

export { metadata };
export default SummaryPage;
