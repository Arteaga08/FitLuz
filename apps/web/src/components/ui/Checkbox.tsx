import { CheckIcon } from '@/components/icons/glyphs/CheckIcon';
import type { ComponentProps, ReactNode } from 'react';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & { children: ReactNode };

// A 22px box inside a 44px target. It starts unchecked unless the caller says otherwise.
const Checkbox = ({ children, ...props }: CheckboxProps) => (
  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
    <span className="relative grid size-[22px] shrink-0 place-items-center">
      <input
        {...props}
        type="checkbox"
        className="peer size-[22px] cursor-pointer appearance-none rounded-check border-[1.5px] border-field-border bg-surface checked:border-brand checked:bg-brand"
      />
      <CheckIcon
        weight="bold"
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute hidden text-on-brand peer-checked:block"
      />
    </span>
    <span className="min-w-0 flex-1">{children}</span>
  </label>
);

export { Checkbox };
