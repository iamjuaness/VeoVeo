import { AppHeader } from "../layout/AppHeader";
import { Skeleton } from "./skeleton";

export function DetailSkeleton() {
  return (
    <div className="min-h-screen bg-background pt-18">
      <AppHeader />
      <div className="container mx-auto px-4 pt-4" aria-busy="true">
        <Skeleton className="h-10 w-24" />
        <div className="mt-2 grid grid-cols-[7rem_minmax(0,1fr)] gap-4 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8">
          <Skeleton className="aspect-2/3 w-full rounded-lg md:row-span-2" />
          <div className="space-y-3 self-end md:self-start">
            <Skeleton className="h-8 w-3/4 md:h-12" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-5 w-2/3" />
          </div>
          <div className="col-span-2 space-y-4 md:col-span-1 md:col-start-2">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-4 w-full max-w-3xl" />
            <Skeleton className="h-4 w-5/6 max-w-3xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
