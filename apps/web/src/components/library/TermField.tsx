'use client';

import type { LibraryTermDto } from '@app/shared';
import { Select } from '@/components/ui/Select';
import { AddTermForm } from './terms/AddTermForm';

type TermFieldProps = {
  label: string;
  placeholder: string;
  terms: LibraryTermDto[];
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
  create: (name: string) => Promise<unknown>;
  onAdded: () => void;
};

// A category or equipment of an exercise. With none to pick, she adds the first one right here.
const TermField = ({ label, placeholder, terms, value, error, onChange, create, onAdded }: TermFieldProps) => {
  // Only active terms can be picked, plus the one this exercise already has.
  const options = terms
    .filter((term) => term.active || term.id === value)
    .map((term) => ({ value: term.id, label: term.name }));

  return options.length > 0 ? (
    <Select label={label} options={options} value={value} error={error} onChange={onChange} />
  ) : (
    <AddTermForm label={label} placeholder={placeholder} error={error} create={create} onAdded={onAdded} />
  );
};

export { TermField };
