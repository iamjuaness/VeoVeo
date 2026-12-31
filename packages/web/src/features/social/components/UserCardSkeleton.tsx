import { Skeleton } from "../../../shared/components/ui/skeleton";

export function UserCardSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b py-3">
      <Skeleton className="size-12 rounded-full" />
      <Skeleton className="h-5 w-32 flex-1" />
      <Skeleton className="h-10 w-20 rounded-lg" />
    </div>
  );
}
