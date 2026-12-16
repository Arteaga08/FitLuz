import type { Icon } from '@/components/icons/IconBase';
import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import { Button } from './Button';

type EmptyStateProps = {
  icon: Icon;
  text: string;
  /** Creates the first one, right where she is told there is none. */
  action?: { label: string; onClick: () => void; disabled?: boolean } | undefined;
};

const EmptyState = ({ icon: IconComponent, text, action }: EmptyStateProps) => (
  <div className="flex flex-col items-center gap-3 rounded-panel bg-surface px-5 py-12 text-center">
    <IconComponent weight="bold" size={32} aria-hidden="true" className="text-brand-strong" />
    <p className="max-w-[40ch] text-muted">{text}</p>
    {action && (
      <Button className="mt-1" disabled={action.disabled} onClick={action.onClick}>
        <PlusIcon weight="bold" size={18} aria-hidden="true" />
        {action.label}
      </Button>
    )}
  </div>
);

export { EmptyState };
