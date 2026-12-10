'use client';

import { ListboxField, type Option } from './ListboxField';

type SelectProps = {
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | undefined;
  hideLabel?: boolean;
};

const Select = ({ value, onChange, ...props }: SelectProps) => (
  <ListboxField {...props} selected={value ? [value] : []} onPick={onChange} />
);

export { Select };
