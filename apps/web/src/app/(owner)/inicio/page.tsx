import type { Metadata } from 'next';
import { HomeView } from '@/components/home/HomeView';
import { ownerSections } from '@/components/shell/sections';

const metadata: Metadata = { title: ownerSections.home.title };

const HomePage = () => <HomeView />;

export { metadata };
export default HomePage;
