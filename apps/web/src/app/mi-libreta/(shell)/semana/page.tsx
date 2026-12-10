import type { Metadata } from 'next';
import { patientSections } from '@/components/shell/sections';
import { SectionPage } from '@/components/shell/SectionPage';

const metadata: Metadata = { title: patientSections.week.title };

const WeekPage = () => <SectionPage section={patientSections.week} />;

export { metadata };
export default WeekPage;
