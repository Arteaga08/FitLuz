'use client';

import { LoadError } from '@/components/patients/LoadError';
import { settingsApi } from '@/lib/api/settings';
import { useResource } from '@/lib/api/useResource';
import { SettingsForm } from './SettingsForm';
import { SettingsSkeleton } from './SettingsSkeleton';

// Mounted only while open, so each opening reads the settings again.
const SettingsContent = ({ onClose }: { onClose: () => void }) => {
  const { data, error, retry } = useResource('settings', settingsApi.get);
  if (data) return <SettingsForm initial={data} onClose={onClose} />;
  if (error) return <LoadError message={error} onRetry={retry} />;
  return <SettingsSkeleton />;
};

export { SettingsContent };
