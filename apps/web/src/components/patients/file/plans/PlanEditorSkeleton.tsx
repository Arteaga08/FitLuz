import { Skeleton } from '@/components/ui/Skeleton';
import { messages } from '@/lib/messages/es-MX';

const PlanEditorSkeleton = () => (
  <div aria-busy="true" aria-label={messages.plans.editor.loading} className="flex flex-col gap-3">
    <Skeleton className="h-11" />
    <Skeleton className="h-11" />
    <Skeleton className="h-40" />
  </div>
);

export { PlanEditorSkeleton };
