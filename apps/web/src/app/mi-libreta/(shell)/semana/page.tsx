import type { Metadata } from 'next';
import { WeekPage } from '@/components/portal/records/WeekPage';
import { patientSections } from '@/components/shell/sections';

const metadata: Metadata = { title: patientSections.week.title };

const Records = () => <WeekPage />;

export { metadata };
export default Records;
