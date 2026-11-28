import { CircleCheck } from "lucide-react"

import type { Exception, ReconcileResult } from "@/app/_mock/types"
import {
  ExceptionsTable,
  type ExceptionRow,
} from "@/components/results/exceptions-table"
import { SummaryCards } from "@/components/results/summary-cards"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

// Highest amount first. Ties are ordered by id so the order never changes
// between renders.
export function sortByAmountAtRisk(exceptions: Exception[]) {
  return exceptions.toSorted(
    (a, b) => b.amountAtRisk - a.amountAtRisk || a.id.localeCompare(b.id)
  )
}

// Knows nothing about where explanations come from: each row already carries
// its explanation as text or as a streaming node.
export function ResultsView({
  summary,
  rows,
}: {
  summary: ReconcileResult["summary"]
  rows: ExceptionRow[]
}) {
  return (
    <div className="flex flex-col gap-6">
      <SummaryCards summary={summary} />

      {rows.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Exceptions</h2>
            </CardTitle>
            <CardDescription>
              Highest amount at risk first. Choose a reference for full details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExceptionsTable rows={rows} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <CircleCheck className="size-10 text-primary" aria-hidden />
            <h2 className="text-lg font-medium">Everything matched</h2>
            <p className="max-w-sm text-muted-foreground">
              Every settlement has a matching bank credit, so no money is at
              risk.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
