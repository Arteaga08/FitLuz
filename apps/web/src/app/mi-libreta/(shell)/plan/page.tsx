import type { Metadata } from 'next';
import { patientSections } from '@/components/shell/sections';
import { SectionPage } from '@/components/shell/SectionPage';

const metadata: Metadata = { title: patientSections.plan.title };

const PlanPage = () => <SectionPage section={patientSections.plan} />;

export { metadata };
export default PlanPage;
