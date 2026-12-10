import type { Metadata } from 'next';
import { LibraryView } from '@/components/library/LibraryView';
import { ownerSections } from '@/components/shell/sections';

const metadata: Metadata = { title: ownerSections.library.title };

const LibraryPage = () => <LibraryView />;

export { metadata };
export default LibraryPage;
