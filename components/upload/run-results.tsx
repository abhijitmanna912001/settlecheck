"use client"

import { useEffect, useRef } from "react"

import { ResultsView } from "@/components/results/results-view"
import { describeType } from "@/components/results/type-descriptions"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/use-language"
import { explainException } from "@/lib/explanations"
import type { ReconcileResult } from "@/lib/types"

// The results of a run made on this page.
export function RunResults({
  result,
  source,
  onCheckAnother,
}: {
  result: ReconcileResult
  source: string
  onCheckAnother: () => void
}) {
  const [language] = useLanguage()
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The form is gone, so move keyboard and screen reader users to the results.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  // The server wrote each explanation in the language chosen when the files
  // were checked. Garvit's templates are pure, so we write them again here in
  // the current language: switching language (from the header or above the
  // table) changes every explanation, including the drawer, with no new
  // upload and no server call. Both switches share useLanguage, so they agree.
  // When explanations come from Claude on the server instead, this will need
  // a request back to the server.
  const rows = result.exceptions.map((exception) => ({
    exception,
    explanation: explainException(exception, language),
    description: describeType(exception.type, language),
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-sm font-medium tracking-wide text-muted-foreground uppercase outline-none"
          >
            Reconciliation results
          </h1>
          <p className="text-sm break-all text-muted-foreground">{source}</p>
        </div>
        <Button size="lg" onClick={onCheckAnother}>
          Check another file
        </Button>
      </div>
      <ResultsView summary={result.summary} rows={rows} animate />
    </div>
  )
}
