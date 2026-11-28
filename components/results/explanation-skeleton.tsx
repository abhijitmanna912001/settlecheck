import { Skeleton } from "@/components/ui/skeleton"

export function ExplanationSkeleton() {
  return (
    <div className="flex flex-col gap-2 py-1" role="status">
      <span className="sr-only">Writing explanation…</span>
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-2/3" />
    </div>
  )
}
