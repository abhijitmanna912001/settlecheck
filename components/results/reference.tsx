import { cn } from "@/lib/utils"

// Settlement IDs, UTRs and bank references. Monospace, because people compare
// them character by character against their bank app, and a monospace face
// keeps 0/O and 1/l/I apart. Long references are cut with "…" here; the
// details drawer always shows the whole value.
export function Reference({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  return (
    <span
      className={cn(
        "max-w-32 truncate font-mono text-xs text-foreground/80 sm:max-w-44 xl:max-w-60",
        className
      )}
    >
      {value}
    </span>
  )
}
