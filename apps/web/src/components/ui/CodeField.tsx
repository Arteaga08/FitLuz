import { TextField, type TextFieldProps } from './TextField';

const CODE_LENGTH = 6;

type CodeFieldProps = Omit<TextFieldProps, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (digits: string) => void;
};

// Authenticator apps show "123 456": anything that is not a digit is dropped. No maxLength, which would
// cut a pasted code before the space is removed.
const CodeField = ({ value, onValueChange, className = '', ...props }: CodeFieldProps) => (
  <TextField
    inputMode="numeric"
    autoComplete="one-time-code"
    {...props}
    value={value}
    onChange={(event) => onValueChange(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
    className={`tracking-[0.35em] ${className}`}
  />
);

export { CodeField, CODE_LENGTH };
