import { CircleCheck } from "lucide-react"

import { ExceptionsPanel } from "@/components/results/exceptions-panel"
import { ExplanationLanguageSwitch } from "@/components/results/explanation-language-switch"
import { fadeIn } from "@/components/results/fade-in"
import { type ExceptionRow } from "@/components/results/exceptions-table"
import { SummaryCards } from "@/components/results/summary-cards"
import {
  Card,
  CardAction,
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
        // overflow-visible from 640px: the card's default overflow-hidden
        // would stop the table header from sticking while you scroll.
        <Card
          className={cn(
            // Tighter padding on phones so all table columns fit.
            "shadow-sm [--card-spacing:--spacing(3)] sm:overflow-visible sm:[--card-spacing:--spacing(6)]",
            fadeIn(4)
          )}
        >
          <CardHeader>
            <CardTitle>
              <h2>Exceptions</h2>
            </CardTitle>
            {/* col-start-1: otherwise, on phones, the grid puts it in the
                empty second column. */}
            <CardDescription className="col-start-1">
              Sorted by what matters most: money not received first, then extra received, then needs a check, then late. Choose a row for full details.
            </CardDescription>
            {/* Phones: its own line under the description. From 640px: top
                right, beside the title. */}
            <CardAction className="col-start-1 row-span-1 row-start-3 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end">
              <ExplanationLanguageSwitch />
            </CardAction>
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
