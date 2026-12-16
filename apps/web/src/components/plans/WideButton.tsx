import { PlusIcon } from '@/components/icons/glyphs/PlusIcon';
import type { ComponentProps } from 'react';

type WideButtonProps = Omit<ComponentProps<'button'>, 'type' | 'className'> & {
  /** Adds to the whole day, not to one block of it. */
  outlined?: boolean;
};

// "Agregar …" across the whole width, under what it adds to.
const WideButton = ({ outlined = false, children, ...props }: WideButtonProps) => (
  <button
    {...props}
    type="button"
    className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-control border-[1.5px] bg-brand-soft text-sm font-semibold text-brand-strong transition-transform duration-150 enabled:active:scale-[0.97] disabled:opacity-50 ${
      outlined ? 'border-brand' : 'border-transparent'
    }`}
  >
    <PlusIcon weight="bold" size={18} aria-hidden="true" />
    {children}
  </button>
);

export { WideButton };
