import { Skeleton } from '@/components/ui/Skeleton';

const PanelLoading = ({ label }: { label: string }) => (
  <div aria-busy="true" aria-label={label} className="flex flex-col gap-3">
    <Skeleton className="h-11" />
    <Skeleton className="h-11" />
  </div>
);

export { PanelLoading };
