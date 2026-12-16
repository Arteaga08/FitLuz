import { CircleNotchIcon } from '@/components/icons/glyphs/CircleNotchIcon';
import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant;
  loading?: boolean;
  /** What is happening, as a gerund: "Guardando". */
  loadingText?: string;
};

const base =
  'inline-flex h-11 items-center justify-center gap-2 rounded-control px-[18px] text-sm font-semibold transition-[transform,background-color] duration-150 enabled:active:scale-[0.97]';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand hover:enabled:bg-brand-hover',
  secondary: 'border-[1.5px] border-border bg-surface text-ink hover:enabled:bg-raised',
  ghost: 'text-ink hover:enabled:bg-raised',
  danger: 'border-[1.5px] border-error bg-surface text-error hover:enabled:bg-error-soft',
};

const buttonClasses = (variant: ButtonVariant = 'primary', className = '') => `${base} ${variants[variant]} ${className}`;

const Button = ({
  variant = 'primary',
  loading = false,
  loadingText,
  disabled,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) => (
  <button
    {...props}
    type={type}
    // Disabled while loading, so it cannot be sent twice.
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={buttonClasses(variant, className)}
  >
    {loading && <CircleNotchIcon weight="bold" size={18} aria-hidden="true" className="animate-spin" />}
    {loading && loadingText ? loadingText : children}
  </button>
);

export { Button, buttonClasses };
export type { ButtonVariant };
