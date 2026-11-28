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
    <div className="flex items-center gap-4">
      {/* The circle is drawing only. The percentage inside and the text next
          to it are real text, so screen readers read them directly. */}
      <div className="relative size-24 shrink-0">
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
            className="stroke-primary"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums">
          {label}
        </span>
      </div>
      <div className="flex flex-col">
        <span className="font-medium">matched cleanly</span>
        <span className="text-sm text-muted-foreground">
          {count.format(summary.cleanMatchCount)} of{" "}
          {count.format(summary.totalSettlements)} settlements
        </span>
      </div>
    </div>
  )
}
