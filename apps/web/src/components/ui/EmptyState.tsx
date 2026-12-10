import type { Icon } from '@phosphor-icons/react';

const EmptyState = ({ icon: IconComponent, text }: { icon: Icon; text: string }) => (
  <div className="flex flex-col items-center gap-3 rounded-panel bg-surface px-5 py-12 text-center">
    <IconComponent weight="bold" size={32} aria-hidden="true" className="text-brand-strong" />
    <p className="max-w-[40ch] text-muted">{text}</p>
  </div>
);

export { EmptyState };
