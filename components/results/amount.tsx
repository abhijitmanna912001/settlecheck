import { formatRupees } from "@/components/results/format"
import { cn } from "@/lib/utils"

// Every rupee figure in the app goes through here, so they all use tabular
// numerals: each digit is the same width, so amounts in a column line up and
// can be compared at a glance.
export function Amount({
  value,
  className,
}: {
  value: number
  className?: string
}) {
  return (
    <span className={cn("tabular-nums", className)}>{formatRupees(value)}</span>
  )
}
