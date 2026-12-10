import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { messages } from '@/lib/messages/es-MX';

const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="flex flex-col items-start gap-3">
    <InlineError>{message}</InlineError>
    <Button variant="secondary" onClick={onRetry}>
      {messages.common.retry}
    </Button>
  </div>
);

export { LoadError };
