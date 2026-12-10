import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

// The content of a section while it arrives.
const PageSkeleton = () => (
  <div role="status" className="flex flex-col gap-3">
    <span className="sr-only">{messages.common.loading}</span>
    <Skeleton className="h-40 rounded-panel" />
    <Skeleton className="h-24 rounded-panel" />
  </div>
);

export { PageSkeleton };
