import { Skeleton } from "../../../shared/components/ui/skeleton";

export function RecommendationSkeleton() {
  return (
    <div className="flex gap-4 rounded-xl border p-4">
      <Skeleton className="h-28 w-20 shrink-0 rounded-lg" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
