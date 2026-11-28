import { CircleHelp, IndianRupee, Undo2 } from "lucide-react"

import { formatRupees } from "@/components/results/format"
import { categoryLabel } from "@/components/results/money"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ReconcileSummary } from "@/lib/types"

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
})
const count = new Intl.NumberFormat("en-IN")

// Uses cleanMatchCount, not matchedCount: matchedCount also includes pairs
// with a short, excess or late problem, which would overstate what is fine.
// Rounds down, so 99.96% shows as 99.9% and never as a misleading 100%.
function cleanMatchPercent({
  cleanMatchCount,
  totalSettlements,
}: ReconcileSummary) {
  if (totalSettlements === 0) return "–"
  const ratio = Math.floor((cleanMatchCount / totalSettlements) * 1000) / 1000
  return percent.format(ratio)
}

export function SummaryCards({ summary }: { summary: ReconcileSummary }) {
  // Three different kinds of money, shown side by side and never combined
  // into one net figure (see the comments on ReconcileSummary).
  const cards = [
    {
      label: categoryLabel.not_received,
      value: summary.totalAtRisk,
      note: "Money you are owed",
      icon: IndianRupee,
    },
    {
      label: categoryLabel.received_extra,
      value: summary.totalOverReceived,
      note: "May have to be returned",
      icon: Undo2,
    },
    {
      label: categoryLabel.unverified,
      value: summary.totalUnverified,
      note: "Couldn't be tied either way",
      icon: CircleHelp,
    },
  ]

  const facts = [
    `Matched cleanly: ${cleanMatchPercent(summary)} (${count.format(summary.cleanMatchCount)} of ${count.format(summary.totalSettlements)})`,
    `${count.format(summary.exceptionCount)} ${summary.exceptionCount === 1 ? "exception" : "exceptions"}`,
  ]
  if (summary.pendingCount > 0) {
    facts.push(
      `${count.format(summary.pendingCount)} pending, still inside the settlement window`
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ label, value, note, icon: Icon }) => (
          <Card key={label} size="sm">
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <Icon className="size-4" aria-hidden />
                {label}
              </CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums">
                {formatRupees(value)}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">{note}</CardContent>
          </Card>
        ))}
      </div>
      <ul className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:gap-4">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </div>
  )
}
