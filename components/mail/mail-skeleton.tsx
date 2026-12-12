import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";

/** Static shell shown while the browser-only mail UI loads. */
export function MailSkeleton() {
  return (
    <div className="bg-canvas flex h-dvh flex-col overflow-hidden" aria-busy="true">
      <header className="bg-canvas border-hairline flex h-(--topbar-height) shrink-0 items-center gap-3 border-b px-3">
        <span aria-hidden className="text-ink text-[13px] leading-none">
          ◆
        </span>
        <span className="text-heading text-ink">inbox</span>
        <div className="flex flex-1 justify-center">
          <Skeleton className="hidden h-8 w-full max-w-[420px] md:block" />
        </div>
        <Skeleton className="h-4 w-16" />
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="bg-surface-1 border-hairline hidden w-(--sidebar-width) shrink-0 flex-col gap-2 border-r p-3 xl:flex">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-6" />
          <Skeleton className="h-6" />
          <Skeleton className="h-6" />
        </div>
        <div className="bg-surface-1 border-hairline hidden w-14 shrink-0 border-r md:block xl:hidden" />
        <div className="bg-surface-1 border-hairline flex min-w-0 flex-1 flex-col lg:w-[420px] lg:flex-none lg:border-r">
          <div className="border-hairline h-10 border-b" />
          <SkeletonRows count={12} />
        </div>
        <div className="bg-surface-1 hidden flex-1 lg:block" />
      </div>
    </div>
  );
}
