'use client';

import type { ReactNode } from 'react';
import { Dialog } from '@/components/ui/Dialog';

type PanelDialogProps = { open: boolean; title: string; onClose: () => void; children: ReactNode };

// Mounted only while open, so each opening reads again what it shows.
const PanelDialog = ({ open, title, onClose, children }: PanelDialogProps) => (
  <Dialog open={open} onClose={onClose} title={title} keepOnBackdrop>
    {open && <div className="flex flex-col gap-4">{children}</div>}
  </Dialog>
);

export { PanelDialog };
