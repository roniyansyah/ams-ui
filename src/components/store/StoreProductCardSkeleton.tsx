import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function StoreProductCardSkeleton() {
  return (
    <Card className="flex h-full flex-col overflow-hidden border-border bg-card shadow-none">
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="space-y-2">
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-3.5 w-2/5" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <div className="mt-auto flex items-end justify-between border-t border-border pt-3.5">
          <Skeleton className="h-9 w-20 rounded-md" />
          <div className="space-y-1">
            <Skeleton className="ml-auto h-3 w-16" />
            <Skeleton className="h-5 w-24" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
