'use client';

import { deferred } from '@/components/ui/deferred';
import { Dialog } from '@/components/ui/Dialog';
import { messages } from '@/lib/messages/es-MX';
import { SettingsSkeleton } from './SettingsSkeleton';

const content = deferred<{ onClose: () => void }>(() => import('./SettingsContent').then((module) => module.SettingsContent), SettingsSkeleton);

const SettingsDialog = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Dialog open={open} onClose={onClose} title={messages.settings.title} keepOnBackdrop tall>
    {open && <content.Component onClose={onClose} />}
  </Dialog>
);

const preloadSettings = content.preload;

export { SettingsDialog, preloadSettings };
