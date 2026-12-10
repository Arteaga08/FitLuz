import type { Metadata } from 'next';
import { PatientList } from '@/components/patients/PatientList';
import { ownerSections } from '@/components/shell/sections';

const metadata: Metadata = { title: ownerSections.patients.title };

const PatientsPage = () => <PatientList />;

export { metadata };
export default PatientsPage;
