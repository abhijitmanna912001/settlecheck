import { CircleCheck, IndianRupee, TriangleAlert } from "lucide-react"

import type { ReconcileResult } from "@/app/_mock/types"
import { formatRupees } from "@/components/results/format"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
})

// Rounds down, so 99.96% shows as 99.9% and never as a misleading 100%.
function matchedPercent({ matchedCount, totalSettlements }: Summary) {
  if (totalSettlements === 0) return "–"
  const ratio = Math.floor((matchedCount / totalSettlements) * 1000) / 1000
  return percent.format(ratio)
}

type Summary = ReconcileResult["summary"]

export function SummaryCards({ summary }: { summary: Summary }) {
  const cards = [
    {
      label: "Total at risk",
      value: formatRupees(summary.totalAtRisk),
      note: "Across all exceptions",
      icon: IndianRupee,
    },
    {
      label: "Exceptions",
      value: summary.exceptionCount.toLocaleString("en-IN"),
      note: "Need a closer look",
      icon: TriangleAlert,
    },
    {
      label: "Matched",
      value: matchedPercent(summary),
      note: `${summary.matchedCount.toLocaleString("en-IN")} of ${summary.totalSettlements.toLocaleString("en-IN")} settlements`,
      icon: CircleCheck,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ label, value, note, icon: Icon }) => (
        <Card key={label} size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <Icon className="size-4" aria-hidden />
              {label}
            </CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {value}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">{note}</CardContent>
        </Card>
      ))}
    </div>
  )
}
