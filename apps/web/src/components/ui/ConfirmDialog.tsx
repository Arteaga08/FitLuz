'use client';

import { messages } from '@/lib/messages/es-MX';
import { Button, type ButtonVariant } from './Button';
import { Dialog } from './Dialog';
import { InlineError } from './InlineError';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  text: string;
  confirm: string;
  busyText: string;
  busy: boolean;
  error: string;
  variant?: ButtonVariant;
  onConfirm: () => void;
  onClose: () => void;
};

const ConfirmDialog = ({ open, title, text, confirm, busyText, busy, error, variant = 'primary', onConfirm, onClose }: ConfirmDialogProps) => (
  <Dialog open={open} onClose={onClose} title={title} busy={busy}>
    <p className="text-muted">{text}</p>
    {error && (
      <div className="mt-3">
        <InlineError>{error}</InlineError>
      </div>
    )}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <Button variant="secondary" disabled={busy} onClick={onClose}>
        {messages.common.cancel}
      </Button>
      <Button variant={variant} loading={busy} loadingText={busyText} onClick={onConfirm}>
        {confirm}
      </Button>
    </div>
  </Dialog>
);

export { ConfirmDialog };
