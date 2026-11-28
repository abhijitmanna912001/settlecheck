import { Skeleton } from "@/components/ui/skeleton"

// Same rough shape as ResultsView, so the page doesn't jump when it arrives.
export function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status">
      <span className="sr-only">Reconciling your files…</span>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-80" />
    </div>
  )
}
