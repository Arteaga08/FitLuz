'use client';

import { useId, useState } from 'react';
import { useDebouncedSearch } from '@/components/library/useDebouncedSearch';
import { Combobox } from '@/components/ui/Combobox';
import { InlineError } from '@/components/ui/InlineError';
import { patientsApi } from '@/lib/api/patients';
import { useLastLoaded } from '@/lib/api/useLastLoaded';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';

const text = messages.agenda.form;

type PatientPickerProps = {
  label: string;
  /** Already chosen when the form opens. */
  initialName?: string | undefined;
  /** The picked patient, or null while she is still typing. */
  onChange: (patientId: string | null, typed: string) => void;
  error?: string | undefined;
};

// Active patients only, and only one picked from the list counts.
const PatientPicker = ({ label, initialName = '', onChange, error }: PatientPickerProps) => {
  const id = useId();
  const [value, setValue] = useState(initialName);
  const [open, setOpen] = useState(false);
  const { setSearch, term } = useDebouncedSearch();
  const found = useResource(open ? `agenda-patients:${term}` : '', async () =>
    open ? patientsApi.list({ search: term, status: 'active', page: 1 }) : null,
  );
  // The list stays on screen while the next search loads.
  const data = useLastLoaded(found.data, found.error);
  const suggestions = (data?.items ?? []).map((patient) => ({ id: patient.id, label: `${patient.firstName} ${patient.lastName}` }));
  const problem = found.error ?? error;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Combobox
        label={label}
        showLabel
        value={value}
        placeholder={text.searchPatient}
        suggestions={suggestions}
        invalid={Boolean(error)}
        describedBy={problem ? `${id}-error` : undefined}
        onOpenChange={setOpen}
        onChange={(next) => {
          setValue(next);
          setSearch(next);
          onChange(null, next);
        }}
        onPick={(patient) => onChange(patient.id, patient.label)}
      />
      {open && data && suggestions.length === 0 && (
        <p role="status" className="text-[0.8125rem] text-muted">
          {text.noResults}
        </p>
      )}
      {problem && <InlineError id={`${id}-error`}>{problem}</InlineError>}
    </div>
  );
};

export { PatientPicker };
