import type { Metadata } from 'next';
import { TodayPage } from '@/components/portal/today/TodayPage';
import { patientSections } from '@/components/shell/sections';

const metadata: Metadata = { title: patientSections.today.title };

const Today = () => <TodayPage />;

export { metadata };
export default Today;
