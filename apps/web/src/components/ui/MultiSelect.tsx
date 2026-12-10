'use client';

import { ListboxField, type Option } from './ListboxField';

type MultiSelectProps = {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  error?: string | undefined;
};

const MultiSelect = ({ value, onChange, ...props }: MultiSelectProps) => (
  <ListboxField
    {...props}
    multiple
    selected={value}
    onPick={(picked) =>
      onChange(value.includes(picked) ? value.filter((item) => item !== picked) : [...value, picked])
    }
  />
);

export { MultiSelect };
