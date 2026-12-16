import { WarningCircleIcon } from '@/components/icons/glyphs/WarningCircleIcon';

// An error next to what caused it, with an icon so it does not depend on color.
const InlineError = ({ id, children }: { id?: string; children: string }) => (
  <p id={id} role="alert" className="flex items-start gap-1.5 text-[0.8125rem] font-semibold text-error">
    <WarningCircleIcon weight="bold" size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
    <span>{children}</span>
  </p>
);

export { InlineError };
