import type { ReconcileSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
})
const count = new Intl.NumberFormat("en-IN")

// Uses cleanMatchCount, not matchedCount: matchedCount also includes pairs
// with a short, excess or late problem, which would overstate what is fine.
// Rounds down, so 99.96% shows as 99.9% and never as a misleading 100%.
function cleanMatchRatio({
  cleanMatchCount,
  totalSettlements,
}: ReconcileSummary) {
  if (totalSettlements === 0) return null
  return Math.floor((cleanMatchCount / totalSettlements) * 1000) / 1000
}

// Every settlement row is exactly one of matched, pending, missing or
// ambiguous (see ReconcileSummary), so these four parts always add up to
// the whole file. Each has a swatch and a label in the legend, so the bar
// never relies on colour alone.
function segments(summary: ReconcileSummary) {
  const withProblem = summary.matchedCount - summary.cleanMatchCount
  const notMatched =
    summary.totalSettlements - summary.matchedCount - summary.pendingCount
  return [
    {
      label: "Matched cleanly",
      value: summary.cleanMatchCount,
      swatch: "bg-success",
    },
    {
      label: "Matched with a problem",
      value: withProblem,
      swatch: "bg-success/35",
    },
    {
      label: "Pending",
      value: summary.pendingCount,
      // Diagonal stripes: not settled yet, rather than wrong.
      swatch:
        "bg-[repeating-linear-gradient(135deg,var(--color-muted-foreground)_0_2px,transparent_2px_5px)] opacity-50",
    },
    {
      label: "Not matched",
      value: Math.max(0, notMatched),
      swatch: "bg-danger",
    },
  ]
}

export function SettlementBar({ summary }: { summary: ReconcileSummary }) {
  const ratio = cleanMatchRatio(summary)
  const parts = segments(summary)
  const total = summary.totalSettlements

  return (
    <section
      aria-labelledby="settlements-heading"
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm shadow-black/[0.03] sm:p-5 lg:flex-row lg:items-center lg:gap-8"
    >
      <div className="flex shrink-0 items-baseline gap-2 lg:w-60">
        <span className="type-headline tabular-nums">
          {ratio === null ? "–" : percent.format(ratio)}
        </span>
        <h2
          id="settlements-heading"
          className="type-small text-muted-foreground"
        >
          of {count.format(total)} settlements matched cleanly
        </h2>
      </div>

      <div className="flex flex-1 flex-col gap-3">
        {/* Drawing only: the legend below says the same in words. */}
        <div
          aria-hidden
          className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {total > 0 &&
            parts.map(({ label, value, swatch }) =>
              value > 0 ? (
                <span
                  key={label}
                  className={cn("h-full", swatch)}
                  style={{ width: `${(value / total) * 100}%` }}
                />
              ) : null
            )}
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
          {parts.map(({ label, value, swatch }) => (
            <li key={label} className="flex items-center gap-2 type-small">
              <span
                aria-hidden
                className={cn("size-2.5 shrink-0 rounded-sm", swatch)}
              />
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium tabular-nums">
                {count.format(value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
