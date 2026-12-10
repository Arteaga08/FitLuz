import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

const NoticeSkeleton = () => (
  <div aria-busy="true" aria-label={messages.publicPages.loading} className="flex flex-col gap-3">
    <Skeleton className="h-9 w-64" />
    <Skeleton className="h-5 w-40" />
    <Skeleton className="h-72" />
  </div>
);

export { NoticeSkeleton };
