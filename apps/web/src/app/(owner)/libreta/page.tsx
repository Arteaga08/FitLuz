import type { Metadata } from 'next';
import { OwnerLog } from '@/components/log/OwnerLog';
import { ownerSections } from '@/components/shell/sections';

const metadata: Metadata = { title: ownerSections.log.title };

const LogPage = () => <OwnerLog />;

export { metadata };
export default LogPage;
