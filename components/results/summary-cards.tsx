import { CircleHelp, IndianRupee, Undo2 } from "lucide-react"

import { categoryStyle } from "@/components/results/category-style"
import { fadeIn } from "@/components/results/fade-in"
import { formatRupees } from "@/components/results/format"
import { MatchRing } from "@/components/results/match-ring"
import { MoneyFigure } from "@/components/results/money-figure"
import { categoryLabel, type MoneyCategory } from "@/components/results/money"
import { Card } from "@/components/ui/card"
import type { ReconcileSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

const count = new Intl.NumberFormat("en-IN")

export function SummaryCards({
  summary,
  animate = false,
}: {
  summary: ReconcileSummary
  // Count-up only for results produced in this browser (see use-count-up.ts).
  animate?: boolean
}) {
  // Three different kinds of money, shown separately and never combined into
  // one net figure (see the comments on ReconcileSummary). "Hasn't reached"
  // rather than "you are owed": a missing credit can still be a timing issue.
  const headline =
    summary.totalAtRisk > 0
      ? `${formatRupees(summary.totalAtRisk)} hasn't reached your bank`
      : "Nothing is missing from your bank"
  const others = `${formatRupees(summary.totalOverReceived)} ${categoryLabel.received_extra.toLowerCase()} · ${formatRupees(summary.totalUnverified)} ${categoryLabel.unverified.toLowerCase()}`

  const cards: {
    category: MoneyCategory
    value: number
    note: string
    icon: typeof IndianRupee
  }[] = [
    {
      category: "not_received",
      value: summary.totalAtRisk,
      note: "Settled by the gateway, not in your bank",
      icon: IndianRupee,
    },
    {
      category: "received_extra",
      value: summary.totalOverReceived,
      note: "May have to be returned",
      icon: Undo2,
    },
    {
      category: "unverified",
      value: summary.totalUnverified,
      note: "Couldn't be tied either way",
      icon: CircleHelp,
    },
  ]

  const facts = [
    `${count.format(summary.exceptionCount)} ${summary.exceptionCount === 1 ? "exception" : "exceptions"}`,
  ]
  if (summary.pendingCount > 0) {
    facts.push(
      `${count.format(summary.pendingCount)} pending, still inside the settlement window`
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        className={cn(
          "flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between",
          fadeIn(0)
        )}
      >
        <div className="flex flex-col gap-2">
          <p className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {headline}
          </p>
          <p className="text-muted-foreground">{others}</p>
        </div>
        <MatchRing summary={summary} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ category, value, note, icon: Icon }, index) => (
          <Card
            key={category}
            size="sm"
            className={cn(
              "relative gap-3 pl-1 shadow-sm",
              fadeIn(index + 1)
            )}
          >
            {/* Accent edge in the category colour. The label and icon carry
                the same meaning, so colour is never the only cue. */}
            <span
              aria-hidden
              className={cn(
                "absolute inset-y-0 left-0 w-1",
                categoryStyle[category].edge
              )}
            />
            <div className="flex items-center gap-2 px-(--card-spacing) text-sm text-muted-foreground">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full",
                  categoryStyle[category].icon
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              {categoryLabel[category]}
            </div>
            <p className="px-(--card-spacing) text-2xl font-semibold">
              <MoneyFigure amount={value} animate={animate} />
            </p>
            <p className="px-(--card-spacing) text-sm text-muted-foreground">
              {note}
            </p>
          </Card>
        ))}
      </div>

      <ul
        className={cn(
          "flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:gap-4",
          fadeIn(4)
        )}
      >
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </div>
  )
}
