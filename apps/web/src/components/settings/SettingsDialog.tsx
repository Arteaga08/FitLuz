'use client';

import { LoadError } from '@/components/patients/LoadError';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { settingsApi } from '@/lib/api/settings';
import { useResource } from '@/lib/api/useResource';
import { messages } from '@/lib/messages/es-MX';
import { SettingsForm } from './SettingsForm';

const text = messages.settings;

// Mounted only while open, so each opening reads the settings again.
const SettingsContent = ({ onClose }: { onClose: () => void }) => {
  const { data, error, retry } = useResource('settings', settingsApi.get);
  if (data) return <SettingsForm initial={data} onClose={onClose} />;
  if (error) return <LoadError message={error} onRetry={retry} />;
  return (
    <div aria-busy="true" aria-label={text.loading} className="flex flex-col gap-3">
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
      <Skeleton className="h-24" />
    </div>
  );
};

const SettingsDialog = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Dialog open={open} onClose={onClose} title={text.title} keepOnBackdrop tall>
    {open && <SettingsContent onClose={onClose} />}
  </Dialog>
);

export { SettingsDialog };
