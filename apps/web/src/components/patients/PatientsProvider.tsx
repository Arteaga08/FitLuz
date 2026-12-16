'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { preloadWhenIdle } from '@/components/ui/deferred';
import { NewPatientDialog, preloadNewPatientForm } from './NewPatientDialog';
import { PatientFileDialog, preloadPatientFile } from './file/PatientFileDialog';
import { useFileParams } from './useFileParams';

type PatientActions = {
  openFile: (id: string) => void;
  openNewPatient: () => void;
  /** Grows every time a patient changes, so lists load again. */
  revision: number;
};

const PatientsContext = createContext<PatientActions>({ openFile: () => {}, openNewPatient: () => {}, revision: 0 });

// The record and the new patient form live here, so any section can open them.
const PatientsProvider = ({ children }: { children: ReactNode }) => {
  const { patientId, tab, open, close, selectTab } = useFileParams();
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);
  const touch = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => preloadWhenIdle(preloadPatientFile, preloadNewPatientForm), []);

  const actions = useMemo(
    () => ({ openFile: (id: string) => open(id), openNewPatient: () => setCreating(true), revision }),
    [open, revision],
  );

  return (
    <PatientsContext value={actions}>
      {children}
      <NewPatientDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          touch();
          // Just created: there is nothing to follow yet.
          open(id, 'datos');
        }}
      />
      <PatientFileDialog patientId={patientId} tab={tab} onTab={selectTab} onClose={close} onChanged={touch} />
    </PatientsContext>
  );
};

const usePatientActions = () => useContext(PatientsContext);

export { PatientsProvider, usePatientActions };
