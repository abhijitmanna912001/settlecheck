import { CircleCheck } from "lucide-react"

import { ExceptionsPanel } from "@/components/results/exceptions-panel"
import { fadeIn } from "@/components/results/fade-in"
import { type ExceptionRow } from "@/components/results/exceptions-table"
import { SummaryCards } from "@/components/results/summary-cards"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { ReconcileSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

// Used by server pages and by the client upload screen, so it must not read
// anything server-only. Each caller builds the rows: explanation and
// description arrive as plain text or as server-rendered nodes.
export function ResultsView({
  summary,
  rows,
  animate = false,
}: {
  summary: ReconcileSummary
  rows: ExceptionRow[]
  // Count-up on the money figures. Only for results made in this browser.
  animate?: boolean
}) {
  return (
    <div className="flex flex-col gap-6">
      <SummaryCards summary={summary} animate={animate} />

      {rows.length > 0 ? (
        <Card className={cn("shadow-sm", fadeIn(4))}>
          <CardHeader>
            <CardTitle>
              <h2>Exceptions</h2>
            </CardTitle>
            <CardDescription>
              Largest amount first. Choose a reference for full details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExceptionsPanel rows={rows} />
          </CardContent>
        </Card>
      ) : (
        <Card className={cn("shadow-sm", fadeIn(4))}>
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
