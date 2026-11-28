"use client"

import { useEffect, useRef } from "react"

import { ResultsView } from "@/components/results/results-view"
import { describeType } from "@/components/results/type-descriptions"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/use-language"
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

  const rows = result.exceptions.map((exception) => ({
    exception,
    explanation: exception.explanation,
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
