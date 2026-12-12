import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

/** Single shimmering block. Size it with className. */
export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-shimmer bg-surface-2 rounded-sm", className)} {...rest} />;
}

/** N 36px shimmer rows for list loading states. */
export function SkeletonRows({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={cn("flex flex-col gap-px p-2", className)}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-9" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}
