import { EmptyState } from '@/components/ui/EmptyState';
import type { Section } from './sections';

// The patient header only carries the logo, so each section brings its own title.
const SectionPage = ({ section }: { section: Section }) => (
  <>
    <h1 className="mb-4 font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{section.title}</h1>
    <EmptyState icon={section.icon} text={section.empty} />
  </>
);

export { SectionPage };
