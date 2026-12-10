'use client';

import type { LibraryTermDto } from '@app/shared';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { messages } from '@/lib/messages/es-MX';
import { TermsPanel, type TermKind } from './TermsPanel';

type TermsDialogProps = {
  open: boolean;
  categories: LibraryTermDto[];
  equipment: LibraryTermDto[];
  revision: number;
  onChanged: () => void;
  onClose: () => void;
};

const text = messages.library.terms;
const kinds = [
  { value: 'categories', label: text.categories.tab },
  { value: 'equipment', label: text.equipment.tab },
] as const;

const TermsDialog = ({ open, categories, equipment, revision, onChanged, onClose }: TermsDialogProps) => {
  const [kind, setKind] = useState<TermKind>('categories');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={text.title}
      // One height for both lists, so switching does not make the box jump.
      className="m-auto h-[min(640px,calc(100dvh-24px))]"
      header={<SegmentedControl label={text.kind} options={kinds} value={kind} onChange={setKind} />}
    >
      <TermsPanel
        key={kind}
        kind={kind}
        terms={kind === 'categories' ? categories : equipment}
        revision={revision}
        onChanged={onChanged}
      />
    </Dialog>
  );
};

export { TermsDialog };
