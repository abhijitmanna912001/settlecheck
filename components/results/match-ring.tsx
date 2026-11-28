import type { ReconcileSummary } from "@/lib/types"

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
})
const count = new Intl.NumberFormat("en-IN")

// Uses cleanMatchCount, not matchedCount: matchedCount also includes pairs
// with a short, excess or late problem, which would overstate what is fine.
// Rounds down, so 99.96% shows as 99.9% and never as a misleading 100%.
function cleanMatchRatio({ cleanMatchCount, totalSettlements }: ReconcileSummary) {
  if (totalSettlements === 0) return null
  return Math.floor((cleanMatchCount / totalSettlements) * 1000) / 1000
}

export function MatchRing({ summary }: { summary: ReconcileSummary }) {
  const ratio = cleanMatchRatio(summary)
  const label = ratio === null ? "–" : percent.format(ratio)

  return (
    // A quiet panel, styled like the summary cards, so the ring has the same
    // visual weight as the headline it sits beside.
    <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-card p-4 pr-6 shadow-xs ring-1 ring-foreground/10">
      {/* The circle is drawing only. The percentage inside and the text next
          to it are real text, so screen readers read them directly. */}
      <div className="relative size-20 shrink-0 sm:size-24">
        <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            strokeWidth="3.5"
            className="stroke-muted"
          />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${(ratio ?? 0) * 100} 100`}
            // Fills once from empty to the real value (see globals.css). The
            // number in the middle never changes, so no wrong percentage is
            // ever shown. No movement with reduced motion.
            className="stroke-primary motion-safe:animate-ring-draw"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-base font-semibold tabular-nums sm:text-lg">
          {label}
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-medium">matched cleanly</span>
        <span className="text-sm text-muted-foreground">
          {count.format(summary.cleanMatchCount)} of{" "}
          {count.format(summary.totalSettlements)} settlements
        </span>
      </div>
    </div>
  )
}
