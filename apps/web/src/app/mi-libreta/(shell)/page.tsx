import type { Metadata } from 'next';
import { patientSections } from '@/components/shell/sections';
import { SectionPage } from '@/components/shell/SectionPage';

const metadata: Metadata = { title: patientSections.today.title };

const TodayPage = () => <SectionPage section={patientSections.today} />;

export { metadata };
export default TodayPage;
