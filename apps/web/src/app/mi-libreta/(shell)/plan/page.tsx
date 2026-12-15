import type { Metadata } from 'next';
import { PlanPage } from '@/components/portal/plan/PlanPage';
import { patientSections } from '@/components/shell/sections';

const metadata: Metadata = { title: patientSections.plan.title };

const Plan = () => <PlanPage />;

export { metadata };
export default Plan;
