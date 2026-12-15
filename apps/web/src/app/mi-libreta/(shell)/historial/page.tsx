import type { Metadata } from 'next';
import { HistoryPage } from '@/components/portal/records/HistoryPage';
import { patientSections } from '@/components/shell/sections';

const metadata: Metadata = { title: patientSections.history.title };

const Records = () => <HistoryPage />;

export { metadata };
export default Records;
