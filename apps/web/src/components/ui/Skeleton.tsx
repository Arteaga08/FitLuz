// A placeholder block. The container that shows it says what is loading.
const Skeleton = ({ className = '' }: { className?: string }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-control bg-raised ${className}`} />
);

export { Skeleton };
