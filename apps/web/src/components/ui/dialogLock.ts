'use client';

import { createContext, useContext, useEffect } from 'react';

const DialogLockContext = createContext<(locked: boolean) => void>(() => {});

// Lets the content of a dialog keep it open while it is sending something.
const useDialogLock = (locked: boolean) => {
  const setLocked = useContext(DialogLockContext);

  useEffect(() => {
    if (!locked) return;
    setLocked(true);
    return () => setLocked(false);
  }, [locked, setLocked]);
};

export { DialogLockContext, useDialogLock };
