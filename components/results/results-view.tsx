import { CircleCheck } from "lucide-react"

import {
  ExceptionsTable,
  type ExceptionRow,
} from "@/components/results/exceptions-table"
import { SummaryCards } from "@/components/results/summary-cards"
import { TypeDescription } from "@/components/results/type-description"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ReconcileSummary } from "@/lib/types"

// Knows nothing about where explanations come from: each row already carries
// its explanation as text, as a streaming node, or as null. This server
// component adds the type description, which the table shows when the
// explanation is null.
export function ResultsView({
  summary,
  rows,
}: {
  summary: ReconcileSummary
  rows: Omit<ExceptionRow, "description">[]
}) {
  const tableRows = rows.map((row) => ({
    ...row,
    description: <TypeDescription type={row.exception.type} />,
  }))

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
            <ExceptionsTable rows={tableRows} />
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
