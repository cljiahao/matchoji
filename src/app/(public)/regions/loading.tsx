import { Skeleton } from '@/components/ui/skeleton';
import { TeaSectionLinks } from '@/components/widgets';
import { PAGE_ROUTES } from '@/lib/constants/routes';

export default function RegionsLoading() {
  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <TeaSectionLinks current={PAGE_ROUTES.REGIONS} />
      <div role="status" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-9 w-48 sm:h-10" />
        <Skeleton className="mt-3 h-5 w-full max-w-md" />
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
