import { messages } from '@/lib/messages/es-MX';
import { Skeleton } from './Skeleton';

// What a dialog shows while its content downloads.
const DialogSkeleton = () => (
  <div aria-busy="true" aria-label={messages.common.loading} className="flex flex-col gap-3">
    <Skeleton className="h-11" />
    <Skeleton className="h-11" />
    <Skeleton className="h-24" />
  </div>
);

export { DialogSkeleton };
