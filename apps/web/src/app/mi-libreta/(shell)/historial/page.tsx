import type { Metadata } from 'next';
import { patientSections } from '@/components/shell/sections';
import { SectionPage } from '@/components/shell/SectionPage';

const metadata: Metadata = { title: patientSections.history.title };

const HistoryPage = () => <SectionPage section={patientSections.history} />;

export { metadata };
export default HistoryPage;
