import type { ConsentStatus } from '@app/shared';
import { Chip } from '@/components/ui/Chip';
import { messages } from '@/lib/messages/es-MX';

const tones = { accepted: 'ok', pending: 'warn', renewal_required: 'warn' } as const;

const ConsentChip = ({ status }: { status: ConsentStatus }) => (
  <Chip tone={tones[status]}>{messages.consentStatus[status]}</Chip>
);

export { ConsentChip };
