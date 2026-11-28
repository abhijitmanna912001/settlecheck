import { LoaderCircle } from "lucide-react"

import { ResultsShell } from "@/components/results/results-header"
import { Skeleton } from "@/components/ui/skeleton"

// Shown while reconcile() runs. The same frame and shapes as the results
// (header, settlement bar, tiles, worksheet), so nothing jumps when they
// arrive.
export function ResultsSkeleton() {
  return (
    <ResultsShell
      header={
        <div className="flex flex-col gap-3">
          <p
            role="status"
            className="flex items-center gap-2 type-small font-medium text-muted-foreground"
          >
            <LoaderCircle
              className="size-4 text-primary motion-safe:animate-spin"
              aria-hidden
            />
            Checking your files…
          </p>
          <Skeleton className="h-10 w-80 max-w-full" />
          <Skeleton className="h-7 w-96 max-w-full" />
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <Skeleton className="h-24 rounded-xl bg-card" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6 lg:grid-cols-12">
          <Skeleton className="col-span-2 h-36 rounded-xl bg-card" />
          <Skeleton className="col-span-2 h-36 rounded-xl bg-card md:col-span-4" />
          <Skeleton className="h-36 rounded-xl bg-card md:col-span-2" />
          <Skeleton className="h-36 rounded-xl bg-card md:col-span-2" />
          <Skeleton className="col-span-2 h-36 rounded-xl bg-card" />
        </div>
        <Skeleton className="h-96 rounded-xl bg-card" />
      </div>
    </ResultsShell>
  )
}
