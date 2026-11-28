import { LoaderCircle } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"

// Shown while reconcile() runs. Same rough shape as the results, so the page
// doesn't jump when they arrive.
export function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <p
        role="status"
        className="flex items-center gap-2 text-sm font-medium text-muted-foreground"
      >
        <LoaderCircle
          className="size-4 text-primary motion-safe:animate-spin"
          aria-hidden
        />
        Checking your files…
      </p>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-10 w-3/4 max-w-2xl xl:h-12" />
          <Skeleton className="h-5 w-1/2 max-w-sm" />
        </div>
        <Skeleton className="h-28 w-full shrink-0 rounded-2xl md:h-32 md:w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  )
}
