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
      <div className="flex items-center justify-between gap-6">
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-10 w-3/4 max-w-lg" />
          <Skeleton className="h-5 w-1/2 max-w-sm" />
        </div>
        <Skeleton className="size-24 shrink-0 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-80" />
    </div>
  )
}
