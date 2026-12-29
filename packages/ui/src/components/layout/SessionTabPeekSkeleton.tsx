import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function SessionTabPeekSkeleton(): React.ReactNode {
  return (
    <div aria-hidden className="mt-2.5 flex flex-col gap-2">
      <Skeleton className="h-8 rounded-lg" />
      <Skeleton className="h-3 rounded" />
      <Skeleton className="h-3 w-2/3 rounded" />
    </div>
  );
}
