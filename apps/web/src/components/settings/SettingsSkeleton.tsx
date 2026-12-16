import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

const SettingsSkeleton = () => (
  <div aria-busy="true" aria-label={messages.settings.loading} className="flex flex-col gap-3">
    <Skeleton className="h-11" />
    <Skeleton className="h-11" />
    <Skeleton className="h-24" />
  </div>
);

export { SettingsSkeleton };
