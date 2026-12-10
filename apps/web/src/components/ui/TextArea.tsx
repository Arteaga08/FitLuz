import { useId, type ComponentProps } from 'react';
import { fieldBox, fieldLabel } from './fieldClasses';
import { InlineError } from './InlineError';

type TextAreaProps = ComponentProps<'textarea'> & { label: string; error?: string | undefined };

const TextArea = ({ label, error, rows = 3, ...props }: TextAreaProps) => {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={`${fieldLabel} cursor-text`}>
        {label}
      </label>
      <textarea
        {...props}
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${fieldBox} resize-y py-2.5`}
      />
      {error && <InlineError id={`${id}-error`}>{error}</InlineError>}
    </div>
  );
};

export { TextArea };
