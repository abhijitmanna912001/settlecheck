import { CircleCheck } from "lucide-react"

import { ExceptionsPanel } from "@/components/results/exceptions-panel"
import { type ExceptionRow } from "@/components/results/exceptions-table"
import { SettlementBar } from "@/components/results/settlement-bar"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import type { ReconcileSummary } from "@/lib/types"

// The workspace: how the settlements matched, then the exceptions to work
// through. Used by server pages and by the client upload screen, so it must
// not read anything server-only. Each caller builds the rows: explanation
// and description arrive as plain text or as server-rendered nodes.
export function ResultsView({
  summary,
  rows,
}: {
  summary: ReconcileSummary
  rows: ExceptionRow[]
}) {
  return (
    // One quick fade when the results arrive, and nothing else moves.
    <div className="flex flex-col gap-6 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in">
      <SettlementBar summary={summary} />

      {rows.length > 0 ? (
        <ExceptionsPanel rows={rows} summary={summary} />
      ) : (
        <Empty className="border bg-card">
          <EmptyHeader>
            <EmptyMedia className="text-success">
              <CircleCheck className="size-8" aria-hidden />
            </EmptyMedia>
            <EmptyTitle>
              <h2>Everything matched</h2>
            </EmptyTitle>
            <EmptyDescription>
              Every settlement has a matching bank credit, so no money is at
              risk.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  )
}
