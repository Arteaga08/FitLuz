'use client';

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Toast } from './Toast';

type ToastContextValue = {
  message: string | null;
  notify: (message: string) => void;
  dismiss: () => void;
  /** The open dialog on top, which has to host the toast: everything outside it is inert. */
  topHost: string | null;
  addHost: (id: string) => () => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [message, setMessage] = useState<string | null>(null);
  const [hosts, setHosts] = useState<string[]>([]);
  const dismiss = useCallback(() => setMessage(null), []);
  const addHost = useCallback((id: string) => {
    setHosts((current) => [...current, id]);
    return () => setHosts((current) => current.filter((host) => host !== id));
  }, []);

  const value = useMemo(
    () => ({ message, notify: setMessage, dismiss, topHost: hosts.at(-1) ?? null, addHost }),
    [message, dismiss, hosts, addHost],
  );

  return (
    <ToastContext value={value}>
      {children}
      {!value.topHost && <Toast message={message} onDismiss={dismiss} />}
    </ToastContext>
  );
};

/** Rendered inside every open dialog. Without a provider it shows nothing. */
const ToastHost = () => {
  const context = useContext(ToastContext);
  const id = useId();
  const addHost = context?.addHost;
  useEffect(() => addHost?.(id), [addHost, id]);
  if (!context || context.topHost !== id) return null;
  return <Toast message={context.message} onDismiss={context.dismiss} />;
};

const silent = () => {};

const useToast = () => useContext(ToastContext)?.notify ?? silent;

export { ToastHost, ToastProvider, useToast };
