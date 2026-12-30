import { Skeleton } from '@/components/ui/skeleton';

export default function HomeLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading">
      <div className="max-w-site mx-auto w-full px-6 pt-12 pb-4 sm:pt-20 sm:pb-10">
        <Skeleton className="mx-auto h-20 w-full max-w-3xl sm:h-30" />
        <Skeleton className="mx-auto mt-4 h-7 w-80 max-w-full" />
        <Skeleton className="mx-auto mt-8 h-13 w-64 rounded-full" />
      </div>
      <div className="max-w-site mx-auto w-full space-y-14 px-6 pt-6 pb-16 sm:pb-24">
        <div className="grid grid-cols-2 gap-4 sm:gap-6">
          <Skeleton className="h-24 rounded-2xl sm:h-32" />
          <Skeleton className="h-24 rounded-2xl sm:h-32" />
        </div>
        <div className="grid gap-14 md:grid-cols-2 md:gap-6">
          {[0, 1].map((column) => (
            <div key={column} className="space-y-3">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
