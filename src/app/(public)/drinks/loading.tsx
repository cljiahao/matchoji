import { Skeleton } from '@/components/ui/skeleton';

export default function DrinksLoading() {
  return (
    <div
      className="max-w-site mx-auto w-full px-6 py-10 sm:py-14"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-9 w-40 sm:h-10" />
      <Skeleton className="mt-3 h-5 w-full max-w-md" />
      <Skeleton className="mt-6 h-13 w-64 rounded-full" />
      <div className="mt-6 space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
