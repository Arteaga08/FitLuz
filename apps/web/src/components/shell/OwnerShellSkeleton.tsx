import { Skeleton } from '@/components/ui/Skeleton';
import { PageSkeleton } from './PageSkeleton';

// Same boxes as the owner shell, so nothing jumps when her data arrives.
const OwnerShellSkeleton = () => (
  <>
    <div className="mx-auto flex w-full max-w-[1200px] items-center gap-4 px-6 pt-[18px] pb-2">
      <Skeleton className="h-7 w-[116px] max-[420px]:hidden" />
      <Skeleton className="h-9 w-40" />
      <span className="flex-1" />
      <Skeleton className="size-11 rounded-full" />
    </div>
    <main id="content" className="mx-auto w-full max-w-[1200px] px-6 pt-4 pb-32">
      <PageSkeleton />
    </main>
    <div className="fixed inset-x-0 bottom-4 flex justify-center px-3">
      <Skeleton className="h-[68px] w-full max-w-[336px] rounded-full sm:max-w-[536px]" />
    </div>
  </>
);

export { OwnerShellSkeleton };
