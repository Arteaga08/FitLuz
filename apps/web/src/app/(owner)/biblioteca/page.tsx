import type { Metadata } from 'next';
import { ownerSections } from '@/components/shell/sections';
import { EmptyState } from '@/components/ui/EmptyState';

const section = ownerSections.library;
const metadata: Metadata = { title: section.title };

const LibraryPage = () => <EmptyState icon={section.icon} text={section.empty} />;

export { metadata };
export default LibraryPage;
