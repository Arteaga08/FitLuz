import { useId, type ComponentProps } from 'react';
import { InlineError } from './InlineError';

type TextFieldProps = ComponentProps<'input'> & { label: string; error?: string | undefined };

const TextField = ({ label, error, className = '', ...props }: TextFieldProps) => {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="cursor-text text-[0.8125rem] font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={id}
        // A form can also mark the field and show one shared message elsewhere.
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={error ? errorId : props['aria-describedby']}
        // 16px on phones: below that, iOS zooms the page when the field takes focus.
        className={`h-11 w-full rounded-field border-[1.5px] border-field-border bg-surface px-3 text-base text-ink placeholder:text-muted hover:enabled:border-muted disabled:cursor-not-allowed disabled:bg-raised aria-invalid:border-error sm:text-[0.9375rem] ${className}`}
      />
      {error && <InlineError id={errorId}>{error}</InlineError>}
    </div>
  );
};

export { TextField };
export type { TextFieldProps };
