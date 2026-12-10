import type { Metadata } from 'next';
import { ownerSections } from '@/components/shell/sections';
import { EmptyState } from '@/components/ui/EmptyState';

const section = ownerSections.patients;
const metadata: Metadata = { title: section.title };

const PatientsPage = () => <EmptyState icon={section.icon} text={section.empty} />;

export { metadata };
export default PatientsPage;
